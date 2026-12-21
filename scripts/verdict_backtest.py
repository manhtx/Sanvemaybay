# Read-only backtest of the price verdict.
# Usage: python3 scripts/verdict_backtest.py <fare_observations.json>
# Download the file with the anon key; never commit it.
import json,statistics,collections,sys
rows=json.load(open(sys.argv[1]))
# daily lowest fare per (route, departure date, trip length) over time
daily=collections.defaultdict(lambda: collections.defaultdict(lambda: 1e18))
for r in rows:
    day=r["observed_at"][:10]; key=(r["origin_airport"],r["destination_airport"],r["depart_local_date"],bool(r["return_local_date"]))
    daily[(r["origin_airport"],r["destination_airport"],bool(r["return_local_date"]))][day]=daily[(r["origin_airport"],r["destination_airport"],bool(r["return_local_date"]))][day]
# simpler: per route, per day: min price across all departure dates (the route's "price today")
route_day=collections.defaultdict(lambda: collections.defaultdict(lambda: 1e18))
dep_day=collections.defaultdict(lambda: 1e18)
for r in rows:
    day=r["observed_at"][:10]; route=(r["origin_airport"],r["destination_airport"])
    route_day[route][day]=min(route_day[route][day],r["price"])
    dep_day[(route,r["depart_local_date"],day)]=min(dep_day[(route,r["depart_local_date"],day)],r["price"])
import datetime as dt
def d(s): return dt.date.fromisoformat(s)
res=collections.Counter(); rows_out=[]
for route,days in route_day.items():
    ds=sorted(days)
    for i,day in enumerate(ds):
        hist=[days[x] for x in ds[:i] if (d(day)-d(x)).days<=90]
        if len(hist)<8: res["no_history"]+=1; continue
        med=statistics.median(hist); p=days[day]; diff=(p-med)/med*100
        label="good" if diff<=-10 else "high" if diff>=10 else "typical"
        # outcome: same-route price 7 days later (min across days within 7 days after)
        later=[days[x] for x in ds if 0<(d(x)-d(day)).days<=7]
        if not later: res["no_future"]+=1; continue
        res[label]+=1
        rows_out.append((label,min(later)<p*0.97))  # did it get >=3% cheaper within a week?
print("label counts",{k:res[k] for k in ("good","typical","high","no_history","no_future")})
base=sum(x for _,x in rows_out)/len(rows_out)
print(f"base rate: cheaper within 7d = {base:.0%} (n={len(rows_out)})")
for lab in ("good","typical","high"):
    v=[x for l,x in rows_out if l==lab]
    if v: print(f"{lab}: cheaper within 7d = {sum(v)/len(v):.0%} (n={len(v)})")
