import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

test("fast-flights-worker Phase 2: 90-day 3-4d grid, trip lengths {3,5,7}, Tet 2027 priority, MULTI airline normalization, and Travelpayouts gate", () => {
  const pyScript = `
import importlib.util, json
from datetime import date

spec = importlib.util.spec_from_file_location("worker", "scripts/fast-flights-worker.py")
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)

# 1. Verify all 8 domestic + 12 regional priority routes exist
expected_domestic = {
    ("SGN", "HAN"), ("HAN", "SGN"), ("SGN", "DAD"), ("HAN", "DAD"),
    ("SGN", "PQC"), ("HAN", "PQC"), ("SGN", "CXR"), ("HAN", "CXR"),
}
expected_intl = {
    ("HAN", "BKK"), ("SGN", "BKK"), ("HAN", "SIN"), ("SGN", "SIN"),
    ("HAN", "ICN"), ("SGN", "ICN"), ("HAN", "TPE"), ("SGN", "TPE"),
    ("HAN", "KUL"), ("SGN", "KUL"), ("HAN", "NRT"), ("SGN", "NRT"),
}
assert expected_domestic.issubset(worker.PRIORITY_ROUTES), "Missing domestic priority routes"
assert expected_intl.issubset(worker.PRIORITY_ROUTES), "Missing regional priority routes"

# 2. Verify 90-day 3-4d grid & Tet 2027 (2027-01-25..2027-02-20) prioritization & trip lengths {3,5,7}
anchor = date(2026, 12, 7)
tet_windows, regular_windows = worker.build_90d_priority_grid(anchor)
assert len(tet_windows) >= 24, f"Expected dense Tet 2027 coverage, got {len(tet_windows)}"
for dep_iso, ret_iso in tet_windows:
    dep = date.fromisoformat(dep_iso)
    ret = date.fromisoformat(ret_iso)
    assert date(2027, 1, 25) <= dep <= date(2027, 2, 20)
    assert (ret - dep).days in (3, 5, 7)

route = {"id": "r1", "origin_code": "SGN", "destination_code": "HAN", "origin_name": "TP.HCM", "destination_name": "Ha Noi", "country": "VN", "region": "domestic"}
w_slot0 = worker.build_scan_windows(route, today=anchor, rotation_slot=0, window_budget=6)
w_slot1 = worker.build_scan_windows(route, today=anchor, rotation_slot=1, window_budget=6)
assert len(w_slot0) == 6
assert w_slot0 != w_slot1, "Consecutive rotation slots must advance across the 90-day grid"
assert any("2027-01-25" <= d <= "2027-02-20" for d, _ in w_slot0), "Tet 2027 must be prioritized in every priority batch"

# 3. Verify MULTI normalization & flight_numbers extraction
class FakeSeg:
    def __init__(self, fn, cc, cn):
        self.flight_number = fn
        self.carrier_code = cc
        self.carrier_name = cn

airline, code, fns, fn_str = worker.normalize_carrier_identity(
    "MULTI",
    ["Vietjet", "Thai AirAsia"],
    [FakeSeg("VJ 901", "VJ", "Vietjet"), FakeSeg("FD 655", "FD", "Thai AirAsia")],
)
assert airline == "Vietjet + Thai AirAsia", f"Unexpected airline: {airline}"
assert code == "VJ+FD", f"Unexpected code: {code}"
assert fns == ["VJ 901", "FD 655"]
assert fn_str == "VJ 901, FD 655"

# 4. Verify Travelpayouts stays strictly disabled without TRAVELPAYOUTS_TOKEN and normalizes cleanly when payload provided
assert worker.collect_travelpayouts_route(route, token="") == []
tp_rows = worker.normalize_travelpayouts_payload(
    {
        "success": True,
        "data": [{
            "origin": "SGN",
            "destination": "HAN",
            "departure_at": "2027-01-29T07:00:00+07:00",
            "return_at": "2027-02-05T18:00:00+07:00",
            "price": 3150000,
            "airline": "VN",
            "flight_number": "214",
            "transfers": 0,
            "duration_to": 130,
            "link": "/search/SGN2901HAN05021",
        }],
    },
    route,
    "2026-12-07T10:00:00Z",
    marker="123456",
)
assert len(tp_rows) == 1
assert tp_rows[0]["source"] == "travelpayouts_aviasales"
assert tp_rows[0]["flight_number"] == "VN 214"
assert "marker=123456" in tp_rows[0]["affiliate_url"]
print(json.dumps({"ok": True, "tet_windows": len(tet_windows), "regular_windows": len(regular_windows)}))
`;

  const stdout = execFileSync("python3", ["-c", pyScript], { encoding: "utf8" });
  const result = JSON.parse(stdout.trim());
  assert.equal(result.ok, true);
  assert.ok(result.tet_windows >= 24);
  assert.ok(result.regular_windows >= 30);
});
