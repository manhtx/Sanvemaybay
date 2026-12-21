import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

test("fast-flights-worker prioritizes core DAD and HPH domestic and regional origin routes", () => {
  const pyScript = `
import importlib.util, json
from datetime import date

spec = importlib.util.spec_from_file_location("worker", "scripts/fast-flights-worker.py")
worker = importlib.util.module_from_spec(spec)
__import__('sys').modules[spec.name] = worker  # dataclasses need this on Python 3.12
spec.loader.exec_module(worker)

expected_dad = {
    ("DAD", "SGN"),
    ("DAD", "HAN"),
    ("DAD", "BKK"),
    ("DAD", "SIN"),
    ("DAD", "ICN"),
    ("DAD", "TPE"),
    ("DAD", "KUL"),
    ("DAD", "NRT"),
}
expected_hph = {
    ("HPH", "SGN"),
    ("HPH", "DAD"),
    ("HPH", "PQC"),
    ("HPH", "BKK"),
    ("HPH", "SIN"),
    ("HPH", "ICN"),
    ("HPH", "KUL"),
    ("HPH", "TPE"),
}

assert expected_dad.issubset(worker.PRIORITY_ROUTES), f"Missing DAD priority routes: {expected_dad - worker.PRIORITY_ROUTES}"
assert expected_hph.issubset(worker.PRIORITY_ROUTES), f"Missing HPH priority routes: {expected_hph - worker.PRIORITY_ROUTES}"

for origin, dest in sorted(expected_dad | expected_hph):
    assert worker.is_priority_route({"origin_code": f" {origin.lower()} ", "destination_code": dest})

# Verify select_routes_for_run prioritizes DAD & HPH routes ahead of non-priority routes
non_priority = [
    {"id": "np-1", "origin_code": "VCA", "destination_code": "PQC"},
    {"id": "np-2", "origin_code": "VDO", "destination_code": "DAD"},
]
dad_route = {"id": "dad-bkk", "origin_code": "DAD", "destination_code": "BKK"}
hph_route = {"id": "hph-sgn", "origin_code": "HPH", "destination_code": "SGN"}

selected = worker.select_routes_for_run(
    non_priority + [dad_route, hph_route],
    route_limit=3,
    priority_batch=2,
)
selected_ids = [r["id"] for r in selected]
assert selected_ids[:2] == ["dad-bkk", "hph-sgn"], f"Expected DAD and HPH priority routes first, got {selected_ids}"
assert len(selected_ids) == 3

# Verify priority scan window budget applies to DAD and HPH routes
anchor = date(2026, 12, 7)
dad_windows = worker.build_scan_windows(dad_route, today=anchor, rotation_slot=0)
hph_windows = worker.build_scan_windows(hph_route, today=anchor, rotation_slot=0)
assert len(dad_windows) == worker.PRIORITY_WINDOWS_PER_ROUTE
assert len(hph_windows) == worker.PRIORITY_WINDOWS_PER_ROUTE

print(json.dumps({
    "ok": True,
    "dad_count": len(expected_dad),
    "hph_count": len(expected_hph),
    "priority_routes_total": len(worker.PRIORITY_ROUTES),
}))
`;

  const stdout = execFileSync("python3", ["-c", pyScript], { encoding: "utf8" });
  const result = JSON.parse(stdout.trim());
  assert.equal(result.ok, true);
  assert.equal(result.dad_count, 8);
  assert.equal(result.hph_count, 8);
  assert.ok(result.priority_routes_total >= 36);
});
