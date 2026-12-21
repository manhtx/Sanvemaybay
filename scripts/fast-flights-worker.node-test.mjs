import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

test("fast-flights-worker Phase 2: 90-day 3-4d grid, trip lengths {3,5,7}, Tet 2027 priority, MULTI airline normalization, and Travelpayouts gate", () => {
  const pyScript = `
import importlib.util, json
from datetime import date

spec = importlib.util.spec_from_file_location("worker", "scripts/fast-flights-worker.py")
worker = importlib.util.module_from_spec(spec)
__import__('sys').modules[spec.name] = worker  # dataclasses need this on Python 3.12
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

test("fast-flights-worker: a provider that withholds fares is an outage, never an empty market or a crash", () => {
  const pyScript = `
import importlib.util, json, os, tempfile
spec = importlib.util.spec_from_file_location("worker", "scripts/fast-flights-worker.py")
w = importlib.util.module_from_spec(spec)
__import__('sys').modules[spec.name] = w  # dataclasses need this on Python 3.12
spec.loader.exec_module(w)

class Box:
    def __init__(self, **kw): self.__dict__.update(kw)
for name in ("Airport", "SimpleDatetime", "SingleFlight", "Flights", "CarbonEmission"):
    setattr(w, name, Box)
w._parse_time = lambda v: tuple(v)

def leg(size=23):
    sf = [None] * 23
    sf[3], sf[4], sf[5], sf[6] = "HAN", "Noi Bai", "Suvarnabhumi", "BKK"
    sf[8], sf[10], sf[11], sf[17] = [8, 0], [10, 0], 120, "A321"
    sf[20], sf[21], sf[22] = [2027, 1, 19], [2027, 1, 19], ["VN", "611", None, "Vietnam Airlines"]
    return sf[:size]
def entry(price, legs): return [["VN", ["Vietnam Airlines"], legs], price]
def payload(*rows): return [None, None, None, [list(rows)]]

# An unpriced row (the shape that crashed production) and a malformed row do not discard good ones
bad = leg(); bad[20] = None
flights, mode = w.parse_flights_payload(payload(entry([[], "tok"], [leg()]), entry([[None, 5550000], "tok"], [leg()]), entry([[None, 1], "t"], [bad])))
assert (len(flights), mode, flights[0].price) == (1, "CUSTOM_FULL", 5550000)

# A truncated leg must not become a false direct flight
try:
    w.parse_flights_payload(payload(entry([[None, 9], "t"], [leg(), leg(10)]))); raise SystemExit("expected drift")
except ValueError: pass

try:
    w.parse_flights_payload(payload(entry([[], "tok"], [leg()]))); raise SystemExit("expected outage")
except w.SourceUnavailable: pass
assert w.parse_flights_payload(payload()) == ([], "VALID_EMPTY")

# After six refusals the worker stops asking
calls = []
w.create_query = w.FlightQuery = w.Passengers = lambda **kw: kw
def refuse(query):
    calls.append(1); raise w.SourceUnavailable("generic page")
w.fetch_all_flights = refuse
route = {"id": "r", "origin_code": "HAN", "destination_code": "BKK", "origin_name": "a", "destination_name": "b", "country": "c", "region": "asia"}
os.environ.update(VITE_SUPABASE_URL="https://x.invalid", VITE_SUPABASE_ANON_KEY="k", SUPABASE_SECRET_KEY="k")
out = tempfile.NamedTemporaryFile(delete=False).name
os.environ["GITHUB_OUTPUT"] = out
w.TRAVELPAYOUTS_TOKEN = ""
w.request_json = lambda *a, **k: [dict(route, id=str(i)) for i in range(20)]
def forbidden(*a, **k): raise SystemExit("an outage must not write to the database")
w.direct_ingest = forbidden
assert w.main() == 0
assert len(calls) == w.SOURCE_CIRCUIT_THRESHOLD, len(calls)
assert open(out).read() == "has_observations=false\\n"

# A genuine parser break still fails loudly
w.SOURCE_CIRCUIT["consecutive_unavailable"] = 0
def broken(query): raise ValueError("format changed")
w.fetch_all_flights = broken
try:
    w.main(); raise SystemExit("expected failure")
except RuntimeError: pass
print(json.dumps({"ok": True}))
`;
  const stdout = execFileSync("python3", ["-c", pyScript], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.equal(JSON.parse(stdout.trim().split("\n").at(-1)).ok, true);
});

test("SerpApi focuses on uncovered international routes and budgets the monthly sweep", () => {
  execFileSync("python3", ["-c", `
import importlib.util, sys
from datetime import datetime, timezone
spec = importlib.util.spec_from_file_location("worker", "scripts/fast-flights-worker.py")
w = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = w
spec.loader.exec_module(w)
now = datetime(2027, 1, 31, 7, tzinfo=timezone.utc)
routes = [{"origin_code": a, "destination_code": b} for a, b in sorted(w.SERPAPI_COVERAGE_ROUTES)]
routes += [{"origin_code": "SGN", "destination_code": str(i)} for i in range(150)]
w.SERPAPI_FORCE = False
w.SERPAPI_MODE = "coverage"
assert w.serpapi_sweep_due(now)
assert w.select_serpapi_routes(routes, now, 3) == routes[:3]
assert w.select_serpapi_routes(routes, now, 250) == routes[:10]
assert ("VDO", "NRT") in w.SERPAPI_COVERAGE_ROUTES
attempts = []
w.serpapi_json = lambda *_: {"plan_searches_left": 11}
w.collect_serpapi_route = lambda route, _, depart, returned: attempts.append((route["origin_code"], depart, returned)) or []
w.run_serpapi_monthly(routes, now.isoformat())
assert len(attempts) == 11 and sum(origin == "VDO" for origin, _, _ in attempts) == 2
assert attempts[-1][1] != attempts[-2][1]
w.SERPAPI_MODE = "monthly"
monthly = w.select_serpapi_routes(routes, now, 250)
assert len(monthly) == 45 and all(r["origin_code"] == "SGN" for r in monthly)
assert monthly != w.select_serpapi_routes(routes, now.replace(month=3), 250)
w.SERPAPI_MODE = "off"
assert not w.serpapi_sweep_due(now.replace(day=1, hour=3))
`]);
});
