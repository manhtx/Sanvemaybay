"""Discover current flight candidates with fast-flights and optional Travelpayouts Data API.

This worker reads enabled routes with the public key, queries prioritized 90-day
date grids (every 3–4 days, trip lengths {3, 5, 7}, prioritizing Tet 2027
2027-01-25..2027-02-20) within a bounded request budget, and writes normalized
observations to Supabase with a server-only secret key.

When TRAVELPAYOUTS_TOKEN is configured (after owner ToS confirmation), it also
queries the official Aviasales v3 Data API in parallel under source
`travelpayouts_aviasales`.
"""

from __future__ import annotations

import json
import math
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any

try:
    from fast_flights import FlightQuery, Passengers, create_query
    from fast_flights.fetcher import fetch_flights_html
    from fast_flights.parser import (
        Airport,
        CarbonEmission,
        Flights,
        SimpleDatetime,
        SingleFlight,
        _parse_time,
    )
    from selectolax.lexbor import LexborHTMLParser
except ImportError:  # Allows offline unit testing without scraper wheels installed
    FlightQuery = None  # type: ignore[assignment]
    Passengers = None  # type: ignore[assignment]
    create_query = None  # type: ignore[assignment]
    fetch_flights_html = None  # type: ignore[assignment]
    Airport = None  # type: ignore[assignment]
    CarbonEmission = None  # type: ignore[assignment]
    Flights = None  # type: ignore[assignment]
    SimpleDatetime = None  # type: ignore[assignment]
    SingleFlight = None  # type: ignore[assignment]
    _parse_time = None  # type: ignore[assignment]
    LexborHTMLParser = None  # type: ignore[assignment]


PRIORITY_ROUTES: set[tuple[str, str]] = {
    # Domestic Vietnam high-demand trunk & leisure routes
    ("SGN", "HAN"),
    ("HAN", "SGN"),
    ("SGN", "DAD"),
    ("HAN", "DAD"),
    ("SGN", "PQC"),
    ("HAN", "PQC"),
    ("SGN", "CXR"),
    ("HAN", "CXR"),
    # Top international hubs from HAN & SGN
    ("HAN", "BKK"),
    ("SGN", "BKK"),
    ("HAN", "SIN"),
    ("SGN", "SIN"),
    ("HAN", "ICN"),
    ("SGN", "ICN"),
    ("HAN", "TPE"),
    ("SGN", "TPE"),
    ("HAN", "KUL"),
    ("SGN", "KUL"),
    ("HAN", "NRT"),
    ("SGN", "NRT"),
    # Domestic & regional routes from Da Nang (DAD)
    ("DAD", "SGN"),
    ("DAD", "HAN"),
    ("DAD", "BKK"),
    ("DAD", "SIN"),
    ("DAD", "ICN"),
    ("DAD", "TPE"),
    ("DAD", "KUL"),
    ("DAD", "NRT"),
    # Domestic & regional routes from Hai Phong (HPH)
    ("HPH", "SGN"),
    ("HPH", "DAD"),
    ("HPH", "PQC"),
    ("HPH", "BKK"),
    ("HPH", "SIN"),
    ("HPH", "ICN"),
    ("HPH", "KUL"),
    ("HPH", "TPE"),
}

PRIORITY_TRIP_LENGTHS: tuple[int, ...] = (3, 5, 7)
TET_2027_START = date(2027, 1, 25)
TET_2027_END = date(2027, 2, 20)

AIRLINE_NAME_TO_IATA: dict[str, str] = {
    "vietnam airlines": "VN",
    "vietjet": "VJ",
    "vietjet air": "VJ",
    "thai vietjet": "VZ",
    "bamboo airways": "QH",
    "vietravel airlines": "VU",
    "sun phuquoc airways": "9G",
    "airasia": "AK",
    "thai airasia": "FD",
    "philippines airasia": "Z2",
    "indonesia airasia": "QZ",
    "scoot": "TR",
    "singapore airlines": "SQ",
    "cathay pacific": "CX",
    "hk express": "UO",
    "hong kong airlines": "HX",
    "china southern": "CZ",
    "china eastern": "MU",
    "air china": "CA",
    "eva air": "BR",
    "china airlines": "CI",
    "starlux": "JX",
    "starlux airlines": "JX",
    "korean air": "KE",
    "asiana": "OZ",
    "asiana airlines": "OZ",
    "jeju air": "7C",
    "ana": "NH",
    "all nippon airways": "NH",
    "japan airlines": "JL",
    "malaysia airlines": "MH",
    "batik air": "OD",
    "thai airways": "TG",
    "bangkok airways": "PG",
    "cebu pacific": "5J",
    "thai lion air": "SL",
    "emirates": "EK",
    "qatar airways": "QR",
    "turkish airlines": "TK",
}

IATA_TO_AIRLINE_NAME: dict[str, str] = {
    "VN": "Vietnam Airlines",
    "VJ": "Vietjet Air",
    "QH": "Bamboo Airways",
    "VU": "Vietravel Airlines",
    "9G": "Sun PhuQuoc Airways",
    "AK": "AirAsia",
    "FD": "Thai AirAsia",
    "TR": "Scoot",
    "SQ": "Singapore Airlines",
    "CX": "Cathay Pacific",
    "UO": "HK Express",
    "CZ": "China Southern",
    "BR": "EVA Air",
    "CI": "China Airlines",
    "JX": "Starlux Airlines",
    "KE": "Korean Air",
    "OZ": "Asiana Airlines",
    "7C": "Jeju Air",
    "NH": "ANA",
    "JL": "Japan Airlines",
    "MH": "Malaysia Airlines",
    "OD": "Batik Air",
    "TG": "Thai Airways",
    "5J": "Cebu Pacific",
    "EK": "Emirates",
    "QR": "Qatar Airways",
    "TK": "Turkish Airlines",
}


def env(name: str, required: bool = True) -> str:
    value = os.environ.get(name, "").strip()
    if required and not value:
        raise RuntimeError(f"{name} is required")
    return value


ROUTE_LIMIT = int(os.environ.get("FAST_FLIGHTS_ROUTE_LIMIT", "20"))
PRIORITY_ROUTE_BATCH = int(os.environ.get("FAST_FLIGHTS_PRIORITY_BATCH", "10"))
WINDOW_LIMIT = int(os.environ.get("FAST_FLIGHTS_WINDOW_LIMIT", "4"))
PRIORITY_WINDOWS_PER_ROUTE = int(os.environ.get("FAST_FLIGHTS_PRIORITY_WINDOWS", "6"))
MAX_QUERY_BUDGET = int(os.environ.get("FAST_FLIGHTS_MAX_QUERIES", "80"))
# A route is scanned again once its last attempt is this old. GitHub starts only some of the
# scheduled runs, so every run takes all the routes that are due instead of a fixed share.
MIN_SCAN_HOURS = float(os.environ.get("FAST_FLIGHTS_MIN_SCAN_HOURS", "0"))
PARALLEL_ROUTES = 6
TRAVELPAYOUTS_CALLS_PER_SECOND = 7.0  # the documented limit is 600 a minute
START_OFFSET = int(os.environ.get("FAST_FLIGHTS_START_OFFSET", "3"))
TRIP_LENGTH_DEFAULT = int(os.environ.get("FAST_FLIGHTS_TRIP_LENGTH_DAYS", "5"))
DRY_RUN = os.environ.get("FAST_FLIGHTS_DRY_RUN", "false").lower() == "true"
DRY_RUN_FULL_JSON = os.environ.get("FAST_FLIGHTS_DRY_RUN_FULL_JSON", "false").lower() == "true"
WORKER_RELEASE_SHA = os.environ.get("DEPLOYED_COMMIT", os.environ.get("GITHUB_SHA", "unknown")).strip() or "unknown"
RUN_ID = os.environ.get("FLYCHEAP_RUN_ID", "").strip() or str(uuid.uuid4())
TRAVELPAYOUTS_TOKEN = os.environ.get("TRAVELPAYOUTS_TOKEN", "").strip()
TRAVELPAYOUTS_MARKER = os.environ.get("TRAVELPAYOUTS_MARKER", "").strip()


@dataclass
class ParsedSegmentWrapper:
    segment: Any
    flight_number: str | None = None
    carrier_code: str | None = None
    carrier_name: str | None = None

    def __getattr__(self, item: str) -> Any:
        return getattr(self.segment, item)


def is_priority_route(route: dict[str, Any]) -> bool:
    pair = (
        str(route.get("origin_code", "")).strip().upper(),
        str(route.get("destination_code", "")).strip().upper(),
    )
    return pair in PRIORITY_ROUTES


def select_routes_for_run(
    enabled_routes: list[dict[str, Any]],
    route_limit: int = ROUTE_LIMIT,
    priority_batch: int = PRIORITY_ROUTE_BATCH,
) -> list[dict[str, Any]]:
    """Selects up to `priority_batch` priority routes (ordered by oldest attempt first)
    plus remaining enabled routes up to `route_limit` so all routes rotate fairly."""
    priority_candidates = [r for r in enabled_routes if is_priority_route(r)]
    other_candidates = [r for r in enabled_routes if not is_priority_route(r)]

    chosen: list[dict[str, Any]] = []
    chosen_ids: set[str] = set()

    for route in priority_candidates[: max(0, min(priority_batch, route_limit))]:
        rid = str(route.get("id") or f"{route.get('origin_code')}:{route.get('destination_code')}")
        chosen.append(route)
        chosen_ids.add(rid)

    remaining_slots = max(0, route_limit - len(chosen))
    pool = other_candidates + [
        r
        for r in priority_candidates
        if str(r.get("id") or f"{r.get('origin_code')}:{r.get('destination_code')}") not in chosen_ids
    ]
    for route in pool[:remaining_slots]:
        chosen.append(route)

    return chosen


def due_routes(routes: list[dict[str, Any]], now: datetime, min_hours: float) -> list[dict[str, Any]]:
    """Routes never attempted, or last attempted at least `min_hours` ago. Keeps the given order."""
    def due(route: dict[str, Any]) -> bool:
        try:
            last = datetime.fromisoformat(str(route.get("last_attempt_at")).replace("Z", "+00:00"))
        except ValueError:
            return True
        return now - last >= timedelta(hours=min_hours)

    return [route for route in routes if due(route)]


class CallPacer:
    """Spaces calls from all threads evenly, so parallel scans stay under a provider's rate limit."""

    def __init__(self, per_second: float) -> None:
        self.interval = 1 / per_second
        self.lock = threading.Lock()
        self.next_at = 0.0

    def wait(self) -> None:
        with self.lock:
            start = max(time.monotonic(), self.next_at)
            self.next_at = start + self.interval
        time.sleep(max(0.0, start - time.monotonic()))


TRAVELPAYOUTS_PACER = CallPacer(TRAVELPAYOUTS_CALLS_PER_SECOND)


def build_90d_priority_grid(today: date) -> tuple[list[tuple[str, str]], list[tuple[str, str]]]:
    """Generates a 90-day departure grid spaced every 3–4 days paired with trip lengths {3, 5, 7}.
    Returns (tet_2027_windows, standard_windows) so Tet 2027 dates are prioritized."""
    offsets: list[int] = []
    day_offset = max(2, min(START_OFFSET, 4))
    step_toggle = 0
    while day_offset <= 90:
        offsets.append(day_offset)
        # Alternate +3 and +4 days (every 3–4 days across 90-day horizon)
        day_offset += 3 if step_toggle % 2 == 0 else 4
        step_toggle += 1

    # Ensure dense 3-day coverage across Tet 2027 (2027-01-25..2027-02-20) whenever within future horizon
    tet_cursor = TET_2027_START
    tet_dates: set[date] = set()
    while tet_cursor <= TET_2027_END:
        if tet_cursor > today and (tet_cursor - today).days <= 120:
            tet_dates.add(tet_cursor)
        tet_cursor += timedelta(days=3)

    all_depart_dates: list[date] = sorted(
        {today + timedelta(days=off) for off in offsets} | tet_dates
    )

    tet_windows: list[tuple[str, str]] = []
    regular_windows: list[tuple[str, str]] = []

    for dep in all_depart_dates:
        is_tet = TET_2027_START <= dep <= TET_2027_END
        for length in PRIORITY_TRIP_LENGTHS:
            ret = dep + timedelta(days=length)
            pair = (dep.isoformat(), ret.isoformat())
            if is_tet:
                tet_windows.append(pair)
            else:
                regular_windows.append(pair)

    return tet_windows, regular_windows


def build_scan_windows(
    route: dict[str, Any],
    today: date | None = None,
    rotation_slot: int | None = None,
    window_budget: int | None = None,
) -> list[tuple[str, str]]:
    """Returns bounded (outbound_iso, return_iso) pairs for a route on this run."""
    anchor = today or date.today()
    if rotation_slot is None:
        now_utc = datetime.now(timezone.utc)
        rotation_slot = int(now_utc.timestamp() // 10_800)  # rotates every 3 hours

    if is_priority_route(route):
        budget = max(1, window_budget if window_budget is not None else PRIORITY_WINDOWS_PER_ROUTE)
        tet_windows, regular_windows = build_90d_priority_grid(anchor)
        selected: list[tuple[str, str]] = []

        if tet_windows:
            tet_quota = min(len(tet_windows), max(2, (budget + 1) // 2))
            tet_start = (rotation_slot * tet_quota) % len(tet_windows)
            for idx in range(tet_quota):
                selected.append(tet_windows[(tet_start + idx) % len(tet_windows)])

        reg_quota = max(0, budget - len(selected))
        if regular_windows and reg_quota > 0:
            reg_start = (rotation_slot * reg_quota) % len(regular_windows)
            for idx in range(reg_quota):
                candidate = regular_windows[(reg_start + idx) % len(regular_windows)]
                if candidate not in selected:
                    selected.append(candidate)

        return selected[:budget]

    # Secondary routes: rotate through configured departure_offsets_days or 14..90d with {3, 5, 7}
    budget = max(1, window_budget if window_budget is not None else WINDOW_LIMIT)
    raw_offsets = route.get("departure_offsets_days")
    offsets = (
        [int(x) for x in raw_offsets if isinstance(x, (int, float)) and 2 <= int(x) <= 186]
        if isinstance(raw_offsets, list) and raw_offsets
        else [7, 14, 28, 45, 60, 75, 90, 120, 150, 180]
    )
    default_len = int(route.get("trip_length_days") or TRIP_LENGTH_DEFAULT)
    lengths = (default_len, 3, 7) if default_len not in PRIORITY_TRIP_LENGTHS else PRIORITY_TRIP_LENGTHS
    pool: list[tuple[str, str]] = []
    for off in offsets:
        dep = anchor + timedelta(days=off)
        trip_len = lengths[(off + rotation_slot) % len(lengths)]
        pool.append((dep.isoformat(), (dep + timedelta(days=trip_len)).isoformat()))

    if not pool:
        return []
    start_idx = (rotation_slot * budget) % len(pool)
    return [pool[(start_idx + i) % len(pool)] for i in range(min(budget, len(pool)))]


def request_json(url: str, headers: dict[str, str], body: bytes | None = None) -> Any:
    retryable_statuses = {408, 425, 429, 500, 502, 503, 504}
    last_error: Exception | None = None
    for attempt in range(3):
        request = urllib.request.Request(url, headers=headers, data=body, method="POST" if body else "GET")
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")[:500]
            last_error = RuntimeError(f"HTTP {error.code} from {url}: {detail}")
            if error.code not in retryable_statuses or attempt == 2:
                raise last_error from error
        except urllib.error.URLError as error:
            last_error = RuntimeError(f"Network error from {url}: {error.reason}")
            if attempt == 2:
                raise last_error from error
        time.sleep(2 ** attempt)
    raise last_error or RuntimeError(f"Request failed: {url}")


def cleanup_old_observations(base_url: str, headers: dict[str, str]) -> None:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    params = urllib.parse.urlencode({"link_kind": "eq.indicative", "timestamp": f"lt.{cutoff}"})
    request = urllib.request.Request(f"{base_url}/rest/v1/flights?{params}", headers=headers, method="DELETE")
    with urllib.request.urlopen(request, timeout=45):
        return


def value(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def date_time(obj: Any) -> tuple[str, str]:
    raw_date = value(obj, "date", []) or []
    raw_time = value(obj, "time", []) or []
    if not raw_date or not raw_time:
        return "", ""
    return (
        "-".join(f"{int(part):02d}" for part in raw_date),
        ":".join(f"{int(part):02d}" for part in raw_time),
    )


def google_source_url(origin: str, destination: str, outbound: str, returned: str) -> str:
    query = f"Flights to {destination} from {origin} on {outbound} through {returned}"
    params = urllib.parse.urlencode({"q": query, "hl": "vi", "curr": "VND"})
    return f"https://www.google.com/travel/flights?{params}"


def normalize_carrier_identity(
    raw_type_code: str,
    raw_airlines: list[Any],
    segments: list[Any],
) -> tuple[str, str, list[str], str | None]:
    """Resolves MULTI airline codes into actual airline names, IATA codes, and flight_numbers."""
    flight_numbers: list[str] = []
    segment_codes: list[str] = []
    segment_names: list[str] = []

    for seg in segments:
        fn_raw = value(seg, "flight_number", None)
        carrier_code = str(value(seg, "carrier_code", "") or "").strip().upper()
        carrier_name = str(value(seg, "carrier_name", "") or "").strip()

        if fn_raw:
            fn_clean = " ".join(str(fn_raw).strip().upper().split())
            if carrier_code and not fn_clean.startswith(carrier_code):
                fn_clean = f"{carrier_code} {fn_clean}"
            if fn_clean and fn_clean not in flight_numbers:
                flight_numbers.append(fn_clean)
            prefix = fn_clean.split(" ")[0]
            if len(prefix) >= 2 and prefix[:2].isalnum():
                code_cand = prefix[:2]
                if code_cand not in segment_codes and code_cand != "MU" or prefix == "MU":
                    if code_cand not in segment_codes:
                        segment_codes.append(code_cand)

        if carrier_code and carrier_code != "MULTI" and carrier_code not in segment_codes:
            segment_codes.append(carrier_code)
        if carrier_name and carrier_name.upper() != "MULTI" and carrier_name not in segment_names:
            segment_names.append(carrier_name)

    airline_names: list[str] = []
    for item in raw_airlines:
        for part in str(item or "").replace("/", "+").replace(",", "+").split("+"):
            cleaned = part.strip()
            if cleaned and cleaned.upper() != "MULTI" and cleaned not in airline_names:
                airline_names.append(cleaned)
    for sname in segment_names:
        if sname not in airline_names:
            airline_names.append(sname)

    resolved_codes: list[str] = list(segment_codes)
    for name in airline_names:
        mapped = AIRLINE_NAME_TO_IATA.get(name.lower())
        if mapped and mapped not in resolved_codes:
            resolved_codes.append(mapped)

    clean_type = str(raw_type_code or "").strip().upper()
    is_multi = not clean_type or clean_type == "MULTI"

    if not airline_names and not is_multi:
        airline_names = [IATA_TO_AIRLINE_NAME.get(clean_type, clean_type)]
    elif not airline_names and resolved_codes:
        airline_names = [IATA_TO_AIRLINE_NAME.get(c, c) for c in resolved_codes]

    airline_display = " + ".join(airline_names) if airline_names else "Nhiều hãng kết hợp"

    if not is_multi and len(airline_names) <= 1:
        code_display = clean_type
    elif resolved_codes:
        code_display = "+".join(resolved_codes[:3])
    elif airline_names:
        fallback_codes = [
            AIRLINE_NAME_TO_IATA.get(n.lower())
            or "".join(ch for ch in n if ch.isalnum())[:3].upper()
            for n in airline_names[:2]
        ]
        code_display = "+".join([c for c in fallback_codes if c]) or "MIX"
    else:
        code_display = "MIX"

    flight_number_str = ", ".join(flight_numbers) if flight_numbers else None
    return airline_display, code_display, flight_numbers, flight_number_str


class SourceUnavailable(Exception):
    """The provider answered, but without usable fare data (generic page or no prices).

    This is never "zero flights": it must not be stored or shown as an empty market.
    """


# Stop asking a provider that keeps refusing us. Retrying cannot help and only adds load.
SOURCE_CIRCUIT_THRESHOLD = 6
SOURCE_UNAVAILABLE = "SOURCE_UNAVAILABLE"
SOURCE_CIRCUIT: dict[str, int] = {"consecutive_unavailable": 0}


def source_circuit_open() -> bool:
    return SOURCE_CIRCUIT["consecutive_unavailable"] >= SOURCE_CIRCUIT_THRESHOLD


def extract_price(price_data: Any) -> float | None:
    """Google sends `[[], token]` for itineraries it lists without a price."""
    if not isinstance(price_data, list) or not price_data:
        return None
    first = price_data[0]
    if not isinstance(first, list) or len(first) < 2:
        return None
    price = first[1]
    if isinstance(price, bool) or not isinstance(price, (int, float)) or price <= 0:
        return None
    return price


def parse_itinerary(entry: list[Any], price: float) -> Any | None:
    flight_data = entry[0]
    typ = flight_data[0] if len(flight_data) > 0 else ""
    airlines = flight_data[1] if len(flight_data) > 1 and isinstance(flight_data[1], list) else []
    segments_raw = flight_data[2] if len(flight_data) > 2 and isinstance(flight_data[2], list) else []
    segments: list[Any] = []
    for sf in segments_raw:
        # Dropping one leg would turn a connection into a false direct flight.
        if not isinstance(sf, list) or len(sf) < 22:
            return None
        base_seg = SingleFlight(
            from_airport=Airport(code=sf[3], name=sf[4]),
            to_airport=Airport(code=sf[6], name=sf[5]),
            departure=SimpleDatetime(date=tuple(sf[20]), time=_parse_time(sf[8])),
            arrival=SimpleDatetime(date=tuple(sf[21]), time=_parse_time(sf[10])),
            duration=sf[11],
            plane_type=sf[17],
        )
        carrier_code = None
        flight_num = None
        carrier_name = None
        if len(sf) > 22 and isinstance(sf[22], list) and len(sf[22]) >= 2:
            c_code = str(sf[22][0] or "").strip().upper()
            f_num = str(sf[22][1] or "").strip()
            carrier_code = c_code or None
            if c_code and f_num:
                flight_num = f"{c_code} {f_num}"
            if len(sf[22]) >= 4 and sf[22][3]:
                carrier_name = str(sf[22][3]).strip()
        segments.append(
            ParsedSegmentWrapper(
                segment=base_seg,
                flight_number=flight_num,
                carrier_code=carrier_code,
                carrier_name=carrier_name,
            )
        )
    if not segments:
        return None
    return Flights(
        type=typ,
        price=price,
        airlines=airlines,
        flights=segments,
        carbon=CarbonEmission(typical_on_route=0, emission=0),
    )


def parse_flights_payload(payload: Any) -> tuple[list[Any], str]:
    """Parse the Best and Other sections. One malformed itinerary never discards the rest."""
    listed = priced = 0
    flights: list[Any] = []
    last_error: Exception | None = None
    for index in (3, 2):
        section = payload[index] if isinstance(payload, list) and len(payload) > index else None
        rows = section[0] if isinstance(section, list) and section and isinstance(section[0], list) else []
        for entry in rows:
            if not isinstance(entry, list) or len(entry) < 2 or not isinstance(entry[0], list):
                continue
            listed += 1
            price = extract_price(entry[1])
            if price is None:
                continue
            priced += 1
            try:
                flight = parse_itinerary(entry, price)
            except (IndexError, KeyError, TypeError, ValueError) as error:
                last_error = error
                continue
            if flight is not None:
                flights.append(flight)
    if flights:
        return flights, "CUSTOM_FULL"
    if priced:
        # Prices are there but nothing parses: a real format change that needs a code fix.
        raise ValueError(f"{priced} priced itineraries, none parseable: {last_error!r}")
    if listed:
        raise SourceUnavailable(f"{listed} itineraries listed without any price")
    return [], "VALID_EMPTY"


def fetch_all_flights(query: Any) -> tuple[list[Any], str]:
    """Fetch every itinerary Google lists for a query, with exactly one request."""
    if fetch_flights_html is None or LexborHTMLParser is None:
        raise RuntimeError("fast-flights dependencies are not installed")

    document = LexborHTMLParser(fetch_flights_html(query))
    title_node = document.css_first("title")
    # Result pages are titled "<origin> đi <destination> | Google ..."; the generic
    # landing page has no route in its title and says nothing about this route.
    if title_node is None or "|" not in title_node.text():
        raise SourceUnavailable("generic page returned instead of route results")
    script = document.css_first(r"script.ds\:1")
    text = script.text() if script else ""
    if "data:" not in text:
        raise SourceUnavailable("route page carries no fare data")
    raw = text.split("data:", 1)[1].lstrip()
    payload, end = json.JSONDecoder().raw_decode(raw)
    if "errorHasStatus: true" in raw[end:end + 200]:
        raise SourceUnavailable("provider reported an error for this query")
    return parse_flights_payload(payload)


def normalize(result: Any, route: dict[str, Any], outbound: str, returned: str, observed_at: str) -> dict[str, Any] | None:
    segments = value(result, "flights", []) or []
    if not segments:
        return None
    first = segments[0]
    last = segments[-1]
    raw_type_code = str(value(result, "type", "")).upper()
    raw_airlines = value(result, "airlines", []) or []
    airline, airline_code, flight_numbers, flight_number = normalize_carrier_identity(
        raw_type_code,
        list(raw_airlines) if isinstance(raw_airlines, (list, tuple)) else [],
        list(segments),
    )
    price = float(value(result, "price", 0) or 0)
    if not airline_code or not airline or price <= 0:
        return None
    origin_code = route["origin_code"]
    destination_code = route["destination_code"]
    depart_date, depart_time = date_time(value(first, "departure", {}))
    arrival_date, arrival_time = date_time(value(last, "arrival", {}))
    if not depart_date or not depart_time or not arrival_date or not arrival_time:
        return None

    flight_durations = sum(int(value(segment, "duration", 0) or 0) for segment in segments)
    elapsed_duration = flight_durations
    try:
        dep_dt = datetime.fromisoformat(f"{depart_date}T{depart_time}")
        arr_dt = datetime.fromisoformat(f"{arrival_date}T{arrival_time}")
        diff_minutes = int((arr_dt - dep_dt).total_seconds() // 60)
        if diff_minutes > 0:
            elapsed_duration = max(diff_minutes, flight_durations)
    except Exception:
        pass
    duration = elapsed_duration
    if duration <= 0:
        return None

    stops = max(0, len(segments) - 1)

    itinerary_key = ":".join([
        origin_code,
        destination_code,
        outbound,
        returned or "",
        airline_code,
        depart_time,
        str(stops),
    ])
    source_url = google_source_url(origin_code, destination_code, outbound, returned)
    return {
        "origin": route["origin_name"],
        "origin_code": origin_code,
        "destination": route["destination_name"],
        "destination_code": destination_code,
        "country": route["country"],
        "region": route["region"],
        "price": round(price),
        "currency": "VND",
        "date": outbound,
        "return_date": returned,
        "airline": airline,
        "airline_code": airline_code,
        "flight_number": flight_number,
        "flight_numbers": flight_numbers,
        "stops": stops,
        "duration": f"{duration // 60}h {duration % 60}m",
        "booking_url": source_url,
        "source": "fast_flights_google",
        "link_kind": "indicative",
        "affiliate_network": None,
        "affiliate_url": None,
        "itinerary_key": itinerary_key,
        "timestamp": observed_at,
        "departure_time": depart_time,
        "arrival_time": f"{arrival_date}T{arrival_time}",
    }


def build_travelpayouts_url(
    origin_code: str,
    destination_code: str,
    depart_date: str,
    return_date: str | None,
    link_path: str | None,
    marker: str = "",
) -> tuple[str, str | None, str | None]:
    if link_path and link_path.startswith("/"):
        sep = "&" if "?" in link_path else "?"
        booking_url = f"https://www.aviasales.com{link_path}{sep}currency=vnd"
    else:
        dep_dm = f"{depart_date[8:10]}{depart_date[5:7]}"
        ret_dm = f"{return_date[8:10]}{return_date[5:7]}" if return_date else ""
        booking_url = f"https://www.aviasales.com/search/{origin_code}{dep_dm}{destination_code}{ret_dm}1?currency=vnd"

    clean_marker = marker.strip()
    if not clean_marker:
        return booking_url, None, None
    affiliate_url = f"{booking_url}&marker={urllib.parse.quote(clean_marker)}"
    return booking_url, affiliate_url, "travelpayouts"


def normalize_travelpayouts_payload(
    payload: Any,
    route: dict[str, Any],
    observed_at: str,
    marker: str = "",
) -> list[dict[str, Any]]:
    if not isinstance(payload, dict) or payload.get("success") is False:
        return []
    data = payload.get("data")
    if not isinstance(data, list):
        return []

    origin_code = str(route["origin_code"]).upper()
    destination_code = str(route["destination_code"]).upper()
    deduped: dict[str, dict[str, Any]] = {}

    for item in data:
        if not isinstance(item, dict):
            continue
        price = float(item.get("price") or 0)
        if price <= 0:
            continue
        dep_iso = str(item.get("departure_at") or "")
        if len(dep_iso) < 10:
            continue
        depart_date = dep_iso[:10]
        ret_iso = str(item.get("return_at") or "")
        return_date = ret_iso[:10] if len(ret_iso) >= 10 else None
        duration_min = int(item.get("duration_to") or item.get("duration") or 0)
        if duration_min <= 0:
            continue
        airline_code = str(item.get("airline") or "").strip().upper()
        if not airline_code:
            continue
        airline_name = IATA_TO_AIRLINE_NAME.get(airline_code, airline_code)
        raw_fn = str(item.get("flight_number") or "").strip()
        full_fn = (
            raw_fn.upper()
            if raw_fn.upper().startswith(airline_code)
            else (f"{airline_code} {raw_fn}" if raw_fn else None)
        )
        stops = max(0, int(item.get("transfers") or 0))
        booking_url, affiliate_url, affiliate_network = build_travelpayouts_url(
            origin_code,
            destination_code,
            depart_date,
            return_date,
            item.get("link") if isinstance(item.get("link"), str) else None,
            marker,
        )
        itinerary_key = ":".join([
            origin_code,
            destination_code,
            depart_date,
            return_date or "",
            full_fn or airline_code,
            str(stops),
            "tp",
        ])
        existing = deduped.get(itinerary_key)
        if existing and existing["price"] <= round(price):
            continue
        deduped[itinerary_key] = {
            "origin": route["origin_name"],
            "origin_code": origin_code,
            "destination": route["destination_name"],
            "destination_code": destination_code,
            "country": route["country"],
            "region": route["region"],
            "price": round(price),
            "currency": "VND",
            "date": depart_date,
            "return_date": return_date,
            "airline": airline_name,
            "airline_code": airline_code,
            "flight_number": full_fn,
            "flight_numbers": [full_fn] if full_fn else [],
            "stops": stops,
            "duration": f"{duration_min // 60}h {duration_min % 60}m",
            "booking_url": booking_url,
            "source": "travelpayouts_aviasales",
            "link_kind": "indicative",
            "affiliate_network": affiliate_network,
            "affiliate_url": affiliate_url,
            "itinerary_key": itinerary_key,
            "timestamp": observed_at,
        }
    return list(deduped.values())


def collect_travelpayouts_route(
    route: dict[str, Any],
    token: str = TRAVELPAYOUTS_TOKEN,
    marker: str = TRAVELPAYOUTS_MARKER,
    today: date | None = None,
) -> list[dict[str, Any]]:
    """Queries Aviasales v3 cached data API ONLY when TRAVELPAYOUTS_TOKEN is present."""
    clean_token = token.strip()
    if len(clean_token) < 8:
        return []

    anchor = today or date.today()
    months: list[str] = []
    for delta_days in (0, 7, 35, 65, 95, 125, 155):  # this month and six months ahead
        m = (anchor + timedelta(days=delta_days)).strftime("%Y-%m")
        if m not in months:
            months.append(m)
    for tet_month in ("2027-01", "2027-02"):
        if tet_month >= anchor.strftime("%Y-%m") and tet_month not in months:
            months.append(tet_month)

    observed_at = datetime.now(timezone.utc).isoformat()
    collected: dict[str, dict[str, Any]] = {}
    headers = {"X-Access-Token": clean_token, "Accept": "application/json"}

    for month in months:  # six months plus the Tet months
        params = urllib.parse.urlencode({
            "origin": route["origin_code"],
            "destination": route["destination_code"],
            "departure_at": month,
            "currency": "vnd",
            "sorting": "price",
            "direct": "false",
            "limit": "1000",
            "one_way": "false",
        })
        url = f"https://api.travelpayouts.com/aviasales/v3/prices_for_dates?{params}"
        try:
            TRAVELPAYOUTS_PACER.wait()
            payload = request_json(url, headers)
            for row in normalize_travelpayouts_payload(payload, route, observed_at, marker):
                collected[row["itinerary_key"]] = row
        except Exception as err:
            print(
                json.dumps({
                    "run_id": RUN_ID,
                    "travelpayouts_warning": {
                        "route": f"{route['origin_code']}-{route['destination_code']}",
                        "month": month,
                        "reason": str(err)[:160],
                    },
                }),
                file=sys.stderr,
            )
            # A new scan replaces the route's previous one, so one with a month missing would
            # erase good fares. Keep the previous scan until the route's next turn.
            return []
    return list(collected.values())


def search_route(
    route: dict[str, Any],
    window_budget: int | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    # Google Flights no longer serves this machine. When the Travelpayouts token is set, the
    # scraper is skipped; a route with no cached Travelpayouts fares is then empty, not failed.
    windows = [] if len(TRAVELPAYOUTS_TOKEN) >= 8 else build_scan_windows(route, window_budget=window_budget)
    observations: dict[str, dict[str, Any]] = {}
    metrics: dict[str, Any] = {
        "is_priority_route": is_priority_route(route),
        "windows_attempted": 0,
        "windows_succeeded": 0,
        "windows_failed": 0,
        "provider_results": 0,
        "normalized_rows": 0,
        "rejected_rows": 0,
        "window_outcomes": [],
        "failure_reasons": [],
    }
    for outbound, returned in windows:
        if source_circuit_open():
            metrics["windows_skipped_source_unavailable"] = metrics.get("windows_skipped_source_unavailable", 0) + 1
            metrics["window_outcomes"].append(SOURCE_UNAVAILABLE)
            continue
        metrics["windows_attempted"] += 1
        window_outcome = "UNKNOWN_ERROR"
        try:
            query = create_query(
                flights=[
                    FlightQuery(date=outbound, from_airport=route["origin_code"], to_airport=route["destination_code"]),
                    FlightQuery(date=returned, from_airport=route["destination_code"], to_airport=route["origin_code"]),
                ],
                seat="economy",
                trip="round-trip",
                passengers=Passengers(adults=1),
                currency="VND",
                language="vi",
            )
            results, parser_mode = fetch_all_flights(query)
            window_outcome = "COMPLETE" if results else "VERIFIED_EMPTY"
            SOURCE_CIRCUIT["consecutive_unavailable"] = 0
            metrics.setdefault("parser_modes", []).append(parser_mode)
        except Exception as error:
            metrics["windows_failed"] += 1
            err_str = str(error)
            if isinstance(error, SourceUnavailable):
                window_outcome = SOURCE_UNAVAILABLE
                SOURCE_CIRCUIT["consecutive_unavailable"] += 1
            elif isinstance(error, (IndexError, KeyError, TypeError, ValueError)):
                window_outcome = "PARSER_SCHEMA_DRIFT"
            elif "429" in err_str or "rate limit" in err_str.lower():
                window_outcome = "RATE_LIMITED"
            elif any(s in err_str.lower() for s in ["timeout", "connection", "network", "urlerror"]):
                window_outcome = "NETWORK_ERROR"
            elif any(code in err_str for code in ["500", "502", "503", "504"]):
                window_outcome = "PROVIDER_ERROR"
            elif "unsupported" in err_str.lower():
                window_outcome = "UNSUPPORTED"
            else:
                window_outcome = "UNKNOWN_ERROR"
            metrics["window_outcomes"].append(window_outcome)
            metrics["failure_reasons"].append({"type": type(error).__name__, "message": err_str[:160], "outcome": window_outcome})
            print(json.dumps({
                "run_id": RUN_ID,
                "window_failure": {
                    "route": f"{route['origin_code']}-{route['destination_code']}",
                    "outbound": outbound,
                    "returned": returned,
                    "outcome": window_outcome,
                    "reason": err_str,
                }
            }), file=sys.stderr)
            continue
        metrics["window_outcomes"].append(window_outcome)
        metrics["windows_succeeded"] += 1
        metrics["provider_results"] += len(results)
        observed_at = datetime.now(timezone.utc).isoformat()
        for result in results:
            try:
                row = normalize(result, route, outbound, returned, observed_at)
            except (TypeError, ValueError, KeyError, IndexError):
                row = None
            if row:
                observations[row["itinerary_key"]] = row
                metrics["normalized_rows"] += 1
            else:
                metrics["rejected_rows"] += 1

    # Parallel Travelpayouts Data API collection when TRAVELPAYOUTS_TOKEN is configured
    if len(TRAVELPAYOUTS_TOKEN) >= 8:
        tp_rows = collect_travelpayouts_route(route)
        metrics["travelpayouts_rows"] = len(tp_rows)
        for tp_row in tp_rows:
            observations[tp_row["itinerary_key"]] = tp_row

    metrics["deduped_rows"] = len(observations)
    return list(observations.values()), metrics


SERPAPI_KEY = os.environ.get("SERPAPI_API_KEY", "").strip()
SERPAPI_MONTHLY_CAP = int(os.environ.get("FAST_FLIGHTS_SERPAPI_CAP", "240"))
SERPAPI_FORCE = os.environ.get("FAST_FLIGHTS_SERPAPI_FORCE", "false").lower() == "true"
SERPAPI_MODE = os.environ.get("FAST_FLIGHTS_SERPAPI_MODE", "")
SERPAPI_COVERAGE_ROUTES = {
    ("HAN", destination)
    for destination in ("AMS", "BNE", "FCO", "LHR", "MUC", "SFO", "VIE", "YVR", "ZRH")
}
# 7 a day is at most 217 of the 250 free searches a month
SERPAPI_DAILY_ROUTES = 7


def serpapi_sweep_due() -> bool:
    """Only its own daily schedule, or a forced run, spends searches."""
    return SERPAPI_FORCE or SERPAPI_MODE == "coverage"


def serpapi_json(path: str, params: dict[str, Any]) -> Any:
    """One bounded request. Error messages deliberately omit credential-bearing URLs."""
    query = urllib.parse.urlencode({**params, "api_key": SERPAPI_KEY})
    request = urllib.request.Request(
        f"https://serpapi.com/{path}?{query}", headers={"Accept": "application/json"}
    )
    with urllib.request.urlopen(request, timeout=12) as response:
        return json.loads(response.read())


def select_serpapi_routes(
    routes: list[dict[str, Any]], now: datetime, credits: int,
) -> list[dict[str, Any]]:
    """The routes Travelpayouts never covers, rotated so none waits more than two days."""
    covered = sorted(
        (route for route in routes if (route["origin_code"], route["destination_code"]) in SERPAPI_COVERAGE_ROUTES),
        key=lambda route: (route["origin_code"], route["destination_code"]),
    )
    if not covered:
        return []
    offset = (now.date().toordinal() * SERPAPI_DAILY_ROUTES) % len(covered)
    return (covered[offset:] + covered[:offset])[:max(0, min(SERPAPI_DAILY_ROUTES, credits))]


def collect_serpapi_route(route: dict[str, Any], observed_at: str, depart: date, return_day: date) -> list[dict[str, Any]]:
    """One SerpApi Google Flights query per route (round trip, fixed dates). Free tier is 250 searches/month."""
    origin_code = str(route["origin_code"]).upper()
    destination_code = str(route["destination_code"]).upper()
    params = {
        "engine": "google_flights",
        "departure_id": origin_code,
        "arrival_id": destination_code,
        "outbound_date": depart.isoformat(),
        "return_date": return_day.isoformat(),
        "type": "1",
        "currency": "VND",
        "hl": "vi",
        "gl": "vn",
        "sort_by": "2",
    }
    payload = serpapi_json("search.json", params)
    if not isinstance(payload, dict) or payload.get("error"):
        raise RuntimeError(f"serpapi: {payload.get('error') if isinstance(payload, dict) else 'bad payload'}")
    rows: dict[str, dict[str, Any]] = {}
    for offer in (payload.get("best_flights") or []) + (payload.get("other_flights") or []):
        legs = offer.get("flights") or []
        amount = offer.get("price")
        if not legs or type(amount) not in (int, float) or not math.isfinite(amount) or amount <= 0:
            continue
        first = legs[0]
        departure_airport = first.get("departure_airport") or {}
        arrival_airport = legs[-1].get("arrival_airport") or {}
        if departure_airport.get("id") != origin_code or arrival_airport.get("id") != destination_code:
            continue
        airline_name = str(first.get("airline") or "").strip()
        flight_number = str(first.get("flight_number") or "").strip() or None
        airline_code = (flight_number or "").split(" ")[0].upper() if flight_number else airline_name[:2].upper()
        dep_time = str(departure_airport.get("time") or "")
        if dep_time[:10] != depart.isoformat():
            continue
        stops = max(0, len(legs) - 1)
        duration_min = int(offer.get("total_duration") or 0)
        itinerary_key = ":".join([origin_code, destination_code, dep_time[:10], return_day.isoformat(), flight_number or airline_code, str(stops), "serp"])
        if duration_min <= 0:
            continue
        price = round(amount)
        existing = rows.get(itinerary_key)
        if existing and existing["price"] <= price:
            continue
        rows[itinerary_key] = {
            "origin": route["origin_name"],
            "origin_code": origin_code,
            "destination": route["destination_name"],
            "destination_code": destination_code,
            "country": route["country"],
            "region": route["region"],
            "price": price,
            "currency": "VND",
            "date": dep_time[:10],
            "return_date": return_day.isoformat(),
            "airline": airline_name or airline_code,
            "airline_code": airline_code,
            "flight_number": flight_number,
            "flight_numbers": [flight_number] if flight_number else [],
            "stops": stops,
            "duration": f"{duration_min // 60}h {duration_min % 60}m",
            "booking_url": google_source_url(origin_code, destination_code, dep_time[:10], return_day.isoformat()),
            "source": "serpapi_google_flights",
            "link_kind": "indicative",
            "affiliate_network": None,
            "affiliate_url": None,
            "itinerary_key": itinerary_key,
            "timestamp": observed_at,
        }
    return list(rows.values())


def run_serpapi_sweep(routes: list[dict[str, Any]], observed_at: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Collect one round-trip sample per selected route within reported account quota."""
    now = datetime.now(timezone.utc)
    today = now.date()
    depart = today + timedelta(days=30)
    return_day = depart + timedelta(days=TRIP_LENGTH_DEFAULT)
    observations: list[dict[str, Any]] = []
    with_rows: list[dict[str, Any]] = []
    account = serpapi_json("account.json", {})
    credits = account.get("plan_searches_left") if isinstance(account, dict) else None
    if type(credits) is not int or credits < 1:
        raise RuntimeError("SerpApi account quota unavailable or exhausted")
    remaining = min(credits, SERPAPI_MONTHLY_CAP)
    selected = select_serpapi_routes(routes, now, remaining)
    for route in selected:
        try:
            found = collect_serpapi_route(route, observed_at, depart, return_day)
        except Exception as err:
            print(json.dumps({"event": "serpapi_route_failed", "route": f"{route.get('origin_code')}-{route.get('destination_code')}", "reason": type(err).__name__}))
            if isinstance(err, urllib.error.HTTPError) and err.code in {401, 403, 429}:
                break
            continue
        if found:
            observations.extend(found)
            with_rows.append(route)
    return observations, with_rows


def classify_failure(error_msg: str) -> str:
    msg = error_msg.lower()
    if "429" in msg or "rate limit" in msg:
        return "RATE_LIMIT"
    if "timeout" in msg or "connection" in msg or "network" in msg or "urlerror" in msg:
        return "NETWORK_ERROR"
    if "json" in msg or "parse" in msg or "syntax" in msg:
        return "PARSER_ERROR"
    if "500" in msg or "502" in msg or "503" in msg or "504" in msg or "provider" in msg:
        return "PROVIDER_ERROR"
    if "unsupported" in msg:
        return "UNSUPPORTED"
    if "no flights" in msg or "zero" in msg or "empty" in msg:
        return "VALID_ZERO"
    return "UNKNOWN"


def direct_ingest(
    base_url: str,
    supabase_secret_key: str,
    routes: list[dict[str, Any]],
    observations: list[dict[str, Any]],
    route_metrics: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    service_headers = {
        "Content-Type": "application/json",
        "apikey": supabase_secret_key,
        "Authorization": f"Bearer {supabase_secret_key}",
        "Prefer": "return=representation",
    }
    grouped: dict[str, list[dict[str, Any]]] = {}
    for observation in observations:
        grouped.setdefault(f"{observation['origin_code']}:{observation['destination_code']}", []).append(observation)
    now_iso = datetime.now(timezone.utc).isoformat()

    def ingest_route(route: dict[str, Any]) -> tuple[int, dict[str, str] | None]:
        key = f"{route['origin_code']}:{route['destination_code']}"
        rows = grouped.get(key, [])
        metrics = route_metrics.get(key, {})
        observed_at = max((row["timestamp"] for row in rows), default=now_iso)
        attempted = int(metrics.get("windows_attempted", 0))
        succeeded = int(metrics.get("windows_succeeded", 0))
        has_degraded = bool(metrics.get("has_degraded_parser", False))
        window_outcomes = metrics.get("window_outcomes", [])

        # NODE PIPE-01 & PIPE-02: scan_runs.status represents execution lifecycle ('completed', 'failed')
        # health_status represents result quality ('healthy', 'partial', 'degraded', 'failed')
        if attempted == 0 and int(metrics.get("travelpayouts_rows", 0)) > 0:
            scan_status = "completed"
            health_status = "healthy"
            failure_class = None
        elif succeeded == attempted and attempted > 0 and not has_degraded:
            scan_status = "completed"
            health_status = "healthy"
            failure_class = None
        elif succeeded > 0 or len(rows) > 0:
            scan_status = "completed"
            health_status = "degraded" if has_degraded else "partial"
            non_complete = [o for o in window_outcomes if o not in ("COMPLETE", "VERIFIED_EMPTY")]
            failure_class = non_complete[0] if non_complete else ("DEGRADED_COVERAGE" if has_degraded else "PARTIAL_WINDOWS")
        else:
            scan_status = "failed"
            health_status = "failed"
            non_complete = [o for o in window_outcomes if o not in ("COMPLETE", "VERIFIED_EMPTY")]
            failure_class = non_complete[0] if non_complete else classify_failure(str(metrics.get("last_error", "All route windows failed")))

        route_update: dict[str, Any] = {
            "last_attempt_at": now_iso,
            "updated_at": now_iso,
        }
        if health_status == "healthy":
            route_update["last_success_at"] = now_iso
            route_update["consecutive_failures"] = 0
            route_update["failure_class"] = None
        elif health_status in ("partial", "degraded"):
            route_update["last_success_at"] = now_iso
            route_update["failure_class"] = failure_class
        else:
            route_update["last_failure_at"] = now_iso
            route_update["consecutive_failures"] = int(route.get("consecutive_failures") or 0) + 1
            route_update["failure_class"] = failure_class

        try:
            update_req = urllib.request.Request(
                f"{base_url}/rest/v1/tracked_routes?id=eq.{route['id']}",
                headers=service_headers,
                data=json.dumps(route_update).encode("utf-8"),
                method="PATCH",
            )
            with urllib.request.urlopen(update_req, timeout=15):
                pass
        except Exception:
            pass

        scan_body = json.dumps({
            "route_id": route["id"],
            "provider": "fast_flights_google",
            "status": scan_status,
            "health_status": health_status,
            "observations_saved": len(rows),
            "started_at": observed_at,
            "completed_at": observed_at,
            "error_message": "All route windows failed" if scan_status == "failed" else None,
            "response_payload": {
                "worker": "fast-flights",
                "source": "github-actions",
                "run_id": RUN_ID,
                "release_sha": WORKER_RELEASE_SHA,
                "failure_class": failure_class,
                "health_status": health_status,
                **metrics,
            },
        }).encode("utf-8")
        try:
            scan_response = request_json(f"{base_url}/rest/v1/scan_runs", service_headers, scan_body)
            scan_id = scan_response[0]["id"]
            if not rows:
                return 0, None
            flight_rows = [{
                "origin": row["origin"], "origin_code": row["origin_code"],
                "destination": row["destination"], "destination_code": row["destination_code"],
                "country": row["country"], "region": row["region"], "price": row["price"],
                "currency": row["currency"], "date": row["date"], "return_date": row["return_date"],
                "airline": row["airline"], "airline_code": row["airline_code"],
                "flight_number": row["flight_number"], "stops": row["stops"],
                "duration": row["duration"], "source": row["source"],
                "booking_url": row["booking_url"], "itinerary_key": row["itinerary_key"],
                "timestamp": row["timestamp"], "route_id": route["id"], "scan_run_id": scan_id,
                "link_kind": row["link_kind"], "affiliate_network": row["affiliate_network"],
                "affiliate_url": row["affiliate_url"],
            } for row in rows]
            flight_headers = {**service_headers, "Prefer": "resolution=merge-duplicates,return=representation"}
            request_json(
                f"{base_url}/rest/v1/flights?on_conflict=itinerary_key,timestamp",
                flight_headers,
                json.dumps(flight_rows).encode("utf-8"),
            )
            return len(flight_rows), None
        except Exception as error:
            return 0, {"route": key, "reason": str(error)}

    with ThreadPoolExecutor(PARALLEL_ROUTES) as pool:
        results = list(pool.map(ingest_route, routes))
    saved = sum(count for count, _ in results)
    failures = [failure for _, failure in results if failure]
    cleanup_old_observations(base_url, service_headers)
    return {
        "run_id": RUN_ID,
        "release_sha": WORKER_RELEASE_SHA,
        "observations_received": len(observations),
        "observations_saved": saved,
        "retention_days": 7,
        "failures": failures,
    }


def write_step_output(name: str, value: str) -> None:
    path = os.environ.get("GITHUB_OUTPUT", "").strip()
    if path:
        with open(path, "a", encoding="utf-8") as handle:
            handle.write(f"{name}={value}\n")


def is_provider_outage(route_metrics: dict[str, dict[str, Any]]) -> bool:
    """True only when every window failed because the provider withheld fares."""
    outcomes = [o for metrics in route_metrics.values() for o in metrics.get("window_outcomes", [])]
    return bool(outcomes) and all(o == SOURCE_UNAVAILABLE for o in outcomes)


def main() -> int:
    started = time.monotonic()
    base_url = env("VITE_SUPABASE_URL").rstrip("/")
    anon_key = env("VITE_SUPABASE_ANON_KEY")
    supabase_secret_key = env("SUPABASE_SECRET_KEY", required=not DRY_RUN)

    public_headers = {"apikey": anon_key, "Authorization": f"Bearer {anon_key}"}
    # Fetch wider enabled pool so priority + rotated routes can be selected within budget
    now = datetime.now(timezone.utc)
    serpapi_due = serpapi_sweep_due()
    fetch_limit = max(ROUTE_LIMIT * 3, 500)
    routes_url = f"{base_url}/rest/v1/tracked_routes?select=*&enabled=eq.true&order=last_attempt_at.asc.nullsfirst,id.asc&limit={fetch_limit}"
    all_enabled_routes = request_json(routes_url, public_headers)
    if not isinstance(all_enabled_routes, list) or not all_enabled_routes:
        raise RuntimeError("No enabled tracked routes were returned")

    use_travelpayouts = len(TRAVELPAYOUTS_TOKEN) >= 8
    due = due_routes(all_enabled_routes, now, MIN_SCAN_HOURS)
    if not due and not serpapi_due:
        write_step_output("has_observations", "false")
        write_step_output("nothing_due", "true")
        print(json.dumps({"event": "no_routes_due", "run_id": RUN_ID, "min_scan_hours": MIN_SCAN_HOURS}))
        return 0
    routes = select_routes_for_run(due, route_limit=ROUTE_LIMIT, priority_batch=PRIORITY_ROUTE_BATCH)
    observations: list[dict[str, Any]] = []
    failures: list[dict[str, str]] = []
    route_metrics: dict[str, dict[str, Any]] = {}
    scanned_routes: list[dict[str, Any]] = []
    remaining_queries = MAX_QUERY_BUDGET

    if use_travelpayouts and not serpapi_due:
        with ThreadPoolExecutor(PARALLEL_ROUTES) as pool:
            for route, (found, metrics) in zip(routes, pool.map(search_route, routes)):
                observations.extend(found)
                route_metrics[f"{route['origin_code']}:{route['destination_code']}"] = metrics
                scanned_routes.append(route)

    for route in ([] if serpapi_due or use_travelpayouts else routes):
        if remaining_queries <= 0 or source_circuit_open():
            break
        desired_windows = PRIORITY_WINDOWS_PER_ROUTE if is_priority_route(route) else WINDOW_LIMIT
        allocated_windows = min(desired_windows, remaining_queries)
        try:
            found, metrics = search_route(route, window_budget=allocated_windows)
            remaining_queries -= int(metrics.get("windows_attempted", allocated_windows))
            observations.extend(found)
            route_metrics[f"{route['origin_code']}:{route['destination_code']}"] = metrics
            scanned_routes.append(route)
        except Exception as error:
            remaining_queries -= 1
            failures.append({"route": f"{route.get('origin_code')}-{route.get('destination_code')}", "reason": str(error)})

    if serpapi_due:
        if not SERPAPI_KEY:
            raise RuntimeError("SerpApi sweep requires a configured API key")
        try:
            serp_obs, serp_routes = run_serpapi_sweep(all_enabled_routes, now.isoformat())
        except Exception as error:  # an empty quota or an outage must not fail the pipeline
            print(json.dumps({"event": "serpapi_unavailable", "reason": type(error).__name__}))
            serp_obs, serp_routes = [], []
        if not serp_obs:
            write_step_output("has_observations", "false")
            write_step_output("nothing_due", "true")
            print("::warning title=SerpApi returned no fares::Quota used up or source unavailable; existing fares were kept.")
            return 0
        observations.extend(serp_obs)
        known = {f"{r['origin_code']}:{r['destination_code']}" for r in scanned_routes}
        scanned_routes.extend(r for r in serp_routes if f"{r['origin_code']}:{r['destination_code']}" not in known)
        print(json.dumps({"event": "serpapi_sweep", "routes_with_rows": len(serp_routes), "observations": len(serp_obs)}))

    # A few thin routes without fares are normal; most of the network without fares is an outage.
    few_empty_routes = use_travelpayouts and len(scanned_routes) * 2 < len(all_enabled_routes)
    provider_outage = is_provider_outage(route_metrics) or (use_travelpayouts and not few_empty_routes)
    if not observations and not failures and provider_outage:
        # Not a code defect: stored fares stay untouched, and the production smoke
        # opens a single incident once the feed is really stale.
        write_step_output("has_observations", "false")
        print("::warning title=Fare source unavailable::The provider returned no fares; existing data was left untouched.")
        print(json.dumps({"event": "fare_source_unavailable", "run_id": RUN_ID, "routes": len(route_metrics)}))
        return 0
    if not observations and not few_empty_routes:
        raise RuntimeError(json.dumps({"message": "fast-flights returned no observations", "failures": failures}))
    if DRY_RUN:
        payload: dict[str, Any] = {
            "run_id": RUN_ID,
            "release_sha": WORKER_RELEASE_SHA,
            "duration_ms": round((time.monotonic() - started) * 1000),
            "routes": len(scanned_routes),
            "observations": len(observations),
            "route_metrics": route_metrics,
            "sample": observations[:3],
            "failures": failures,
        }
        if DRY_RUN_FULL_JSON:
            payload["observations_data"] = observations
        print(json.dumps(payload))
        return 0
    result = direct_ingest(base_url, supabase_secret_key, scanned_routes, observations, route_metrics)
    write_step_output("has_observations", "true" if result["observations_saved"] > 0 else "false")
    print(json.dumps({
        "event": "fast_flights_run_completed",
        "run_id": RUN_ID,
        "release_sha": WORKER_RELEASE_SHA,
        "duration_ms": round((time.monotonic() - started) * 1000),
        "routes": len(scanned_routes),
        "observations": len(observations),
        "route_metrics": route_metrics,
        "ingest": result,
        "failures": failures,
    }))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"fast-flights worker failed: {error}", file=sys.stderr)
        raise SystemExit(1)
