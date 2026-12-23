-- Price history that survives scan volume.
-- One lowest price per day and cohort is kept for the baseline and the route charts. The raw
-- ledger grows by tens of thousands of rows a day, so readers that take "the newest N rows"
-- lose their history as volume rises, and the raw rows alone would fill the free database.

BEGIN;

CREATE TABLE IF NOT EXISTS public.fare_daily_lows (
  origin_airport TEXT NOT NULL,
  destination_airport TEXT NOT NULL,
  trip_bucket TEXT NOT NULL,
  depart_month DATE NOT NULL,
  stops SMALLINT NOT NULL,          -- 2 means two or more
  slow BOOLEAN NOT NULL,            -- over 1.75x the fastest journey seen for that departure date
  observed_day DATE NOT NULL,       -- UTC
  price NUMERIC NOT NULL CHECK (price > 0),
  PRIMARY KEY (origin_airport, destination_airport, observed_day, trip_bucket, depart_month, stops, slow)
);

ALTER TABLE public.fare_daily_lows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read of daily fare lows" ON public.fare_daily_lows;
CREATE POLICY "Public read of daily fare lows" ON public.fare_daily_lows FOR SELECT USING (true);
REVOKE ALL ON public.fare_daily_lows FROM anon, authenticated;
GRANT SELECT ON public.fare_daily_lows TO anon, authenticated;
GRANT ALL ON public.fare_daily_lows TO service_role;

-- Same buckets as tripLengthBucket() in supabase/functions/_shared/observed-fares.ts
CREATE OR REPLACE FUNCTION public.fare_trip_bucket(p_depart DATE, p_return DATE)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_return IS NULL OR p_return < p_depart THEN 'ow'
    WHEN p_return - p_depart <= 2 THEN '1-2d'
    WHEN p_return - p_depart <= 5 THEN '3-5d'
    WHEN p_return - p_depart <= 9 THEN '6-9d'
    ELSE '10d+'
  END;
$$;

CREATE OR REPLACE FUNCTION public.roll_up_fare_observations()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.fare_daily_lows AS lows
  SELECT n.origin_airport, n.destination_airport,
         public.fare_trip_bucket(n.depart_local_date, n.return_local_date),
         date_trunc('month', n.depart_local_date)::date,
         least(n.stops, 2)::smallint,
         coalesce(n.duration_minutes > 1.75 * fastest.minutes, false),
         (n.observed_at AT TIME ZONE 'UTC')::date,
         min(n.price)
  FROM new_rows n
  LEFT JOIN (
    SELECT d.origin_airport, d.destination_airport, d.depart_local_date,
           (SELECT min(o.duration_minutes) FROM public.fare_observations o
            WHERE o.origin_airport = d.origin_airport
              AND o.destination_airport = d.destination_airport
              AND o.depart_local_date = d.depart_local_date
              AND o.duration_minutes > 0) AS minutes
    FROM (SELECT DISTINCT origin_airport, destination_airport, depart_local_date FROM new_rows) d
  ) fastest USING (origin_airport, destination_airport, depart_local_date)
  WHERE n.currency = 'VND'
  GROUP BY 1, 2, 3, 4, 5, 6, 7
  ON CONFLICT (origin_airport, destination_airport, observed_day, trip_bucket, depart_month, stops, slow)
  DO UPDATE SET price = excluded.price WHERE excluded.price < lows.price;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.roll_up_fare_observations() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS fare_observations_roll_up ON public.fare_observations;
CREATE TRIGGER fare_observations_roll_up
  AFTER INSERT ON public.fare_observations
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.roll_up_fare_observations();

-- Everything recorded so far
INSERT INTO public.fare_daily_lows AS lows
SELECT origin_airport, destination_airport,
       public.fare_trip_bucket(depart_local_date, return_local_date),
       date_trunc('month', depart_local_date)::date,
       least(stops, 2)::smallint,
       coalesce(duration_minutes > 1.75 * fastest, false),
       (observed_at AT TIME ZONE 'UTC')::date,
       min(price)
FROM (
  SELECT o.*, min(nullif(duration_minutes, 0)) OVER (
    PARTITION BY origin_airport, destination_airport, depart_local_date
  ) AS fastest
  FROM public.fare_observations o
  WHERE currency = 'VND'
) past
GROUP BY 1, 2, 3, 4, 5, 6, 7
ON CONFLICT (origin_airport, destination_airport, observed_day, trip_bucket, depart_month, stops, slow)
DO UPDATE SET price = excluded.price WHERE excluded.price < lows.price;

-- Route charts and the route verdict: at most one row per day
CREATE OR REPLACE VIEW public.route_daily_lows WITH (security_invoker = true) AS
SELECT origin_airport, destination_airport, observed_day, min(price) AS price
FROM public.fare_daily_lows
GROUP BY origin_airport, destination_airport, observed_day;
GRANT SELECT ON public.route_daily_lows TO anon, authenticated, service_role;

-- Feed scoring: one entry per cohort that can still depart. `key` equals timeSeriesCohortKey().
CREATE OR REPLACE FUNCTION public.fare_cohort_history(p_days INT DEFAULT 90)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('key', key, 'days', days, 'prices', prices)), '[]'::jsonb)
  FROM (
    SELECT concat_ws(':', origin_airport, destination_airport,
                     CASE WHEN trip_bucket = 'ow' THEN 'one_way' ELSE 'round_trip' END,
                     trip_bucket, to_char(depart_month, 'YYYY-MM'),
                     CASE stops WHEN 0 THEN 'nonstop' ELSE '1stop' END) AS key,
           jsonb_agg(observed_day ORDER BY observed_day) AS days,
           jsonb_agg(price ORDER BY observed_day) AS prices
    FROM public.fare_daily_lows
    WHERE NOT slow AND stops < 2
      AND observed_day >= (now() AT TIME ZONE 'UTC')::date - p_days
      AND depart_month >= date_trunc('month', now() AT TIME ZONE 'UTC')::date
    GROUP BY origin_airport, destination_airport, trip_bucket, depart_month, stops
  ) cohorts;
$$;
REVOKE ALL ON FUNCTION public.fare_cohort_history(INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fare_cohort_history(INT) TO service_role;

-- Snapshots cascade from flights; without this index each deleted flight scans the whole feed.
CREATE INDEX IF NOT EXISTS observed_fare_snapshots_observation_idx
  ON public.observed_fare_snapshots (observation_id);

-- Bounded storage. Each full scan replaces the previous one, so older copies carry nothing the
-- daily lows do not. Rows the live feed still points at are never removed.
CREATE OR REPLACE FUNCTION public.prune_replaced_fares(p_dry_run BOOLEAN DEFAULT TRUE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_flights BIGINT;
  v_ledger BIGINT;
  v_lows BIGINT;
BEGIN
  CREATE TEMP TABLE replaced_flights ON COMMIT DROP AS
  WITH latest AS (
    SELECT origin_code, destination_code, max("timestamp") AS newest
    FROM public.flights WHERE source = 'travelpayouts_aviasales'
    GROUP BY origin_code, destination_code
  )
  SELECT f.id FROM public.flights f JOIN latest USING (origin_code, destination_code)
  WHERE f.source = 'travelpayouts_aviasales'
    AND f."timestamp" < latest.newest
    AND f."timestamp" < now() - interval '8 hours'
    AND NOT EXISTS (SELECT 1 FROM public.observed_fare_snapshots s WHERE s.observation_id = f.id)
  LIMIT 20000;

  IF p_dry_run THEN
    SELECT count(*) INTO v_flights FROM replaced_flights;
    SELECT count(*) INTO v_ledger FROM public.fare_observations
      WHERE provider = 'travelpayouts_aviasales' AND observed_at < now() - interval '3 days';
    SELECT count(*) INTO v_lows FROM public.fare_daily_lows WHERE observed_day < current_date - 400;
  ELSE
    DELETE FROM public.flights f USING replaced_flights r WHERE f.id = r.id;
    GET DIAGNOSTICS v_flights = ROW_COUNT;
    DELETE FROM public.fare_observations WHERE id IN (
      SELECT id FROM public.fare_observations
      WHERE provider = 'travelpayouts_aviasales' AND observed_at < now() - interval '3 days'
      LIMIT 20000
    );
    GET DIAGNOSTICS v_ledger = ROW_COUNT;
    DELETE FROM public.fare_daily_lows WHERE observed_day < current_date - 400;
    GET DIAGNOSTICS v_lows = ROW_COUNT;
  END IF;
  DROP TABLE replaced_flights;
  RETURN jsonb_build_object(
    'replaced_flights', v_flights, 'replaced_observations', v_ledger, 'old_daily_lows', v_lows
  );
END;
$$;
REVOKE ALL ON FUNCTION public.prune_replaced_fares(BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_replaced_fares(BOOLEAN) TO service_role;

CREATE INDEX IF NOT EXISTS fare_observations_provider_time_idx
  ON public.fare_observations (provider, observed_at);

COMMIT;
