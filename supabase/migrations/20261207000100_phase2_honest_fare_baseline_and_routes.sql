-- Migration: 20261207000100_phase2_honest_fare_baseline_and_routes.sql
-- Phase 2: Additive columns for honest historical fare baseline, verification flags,
-- parsed flight numbers, and expanded domestic + regional priority routes (including Tet 2027).
-- Preserves all existing tables, RLS policies, and migration history untouched.

BEGIN;

-- 1. Additive columns on observed_fare_snapshots
ALTER TABLE public.observed_fare_snapshots
  ADD COLUMN IF NOT EXISTS needs_verification BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS historical_days INT NOT NULL DEFAULT 0 CHECK (historical_days >= 0),
  ADD COLUMN IF NOT EXISTS flight_numbers TEXT[];

CREATE INDEX IF NOT EXISTS observed_fare_snapshot_confidence_rank_idx
  ON public.observed_fare_snapshots (needs_verification ASC, deal_score DESC, confidence_percent DESC, observed_at DESC);

-- 2. Ensure domestic (including Cam Ranh CXR) and priority regional routes are enabled
-- (cardinality <= 15 satisfies tracked_routes_departure_offsets_check; worker generates dense 3-4d 90d grid dynamically)
INSERT INTO public.tracked_routes (
  origin_code,
  destination_code,
  origin_name,
  destination_name,
  country,
  region,
  trip_length_days,
  departure_offsets_days,
  deal_threshold_percent
)
VALUES
  ('SGN', 'HAN', 'TP. Hồ Chí Minh', 'Hà Nội', 'Việt Nam', 'domestic', 5, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'SGN', 'Hà Nội', 'TP. Hồ Chí Minh', 'Việt Nam', 'domestic', 5, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'DAD', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Việt Nam', 'domestic', 3, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'DAD', 'Hà Nội', 'Đà Nẵng', 'Việt Nam', 'domestic', 3, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('DAD', 'SGN', 'Đà Nẵng', 'TP. Hồ Chí Minh', 'Việt Nam', 'domestic', 3, ARRAY[7,14,21,30,45,60,75,90], 10),
  ('DAD', 'HAN', 'Đà Nẵng', 'Hà Nội', 'Việt Nam', 'domestic', 3, ARRAY[7,14,21,30,45,60,75,90], 10),
  ('SGN', 'PQC', 'TP. Hồ Chí Minh', 'Phú Quốc', 'Việt Nam', 'domestic', 3, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'PQC', 'Hà Nội', 'Phú Quốc', 'Việt Nam', 'domestic', 5, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'CXR', 'TP. Hồ Chí Minh', 'Nha Trang (Cam Ranh)', 'Việt Nam', 'domestic', 3, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'CXR', 'Hà Nội', 'Nha Trang (Cam Ranh)', 'Việt Nam', 'domestic', 5, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('CXR', 'SGN', 'Nha Trang (Cam Ranh)', 'TP. Hồ Chí Minh', 'Việt Nam', 'domestic', 3, ARRAY[7,14,21,30,45,60,75,90], 10),
  ('CXR', 'HAN', 'Nha Trang (Cam Ranh)', 'Hà Nội', 'Việt Nam', 'domestic', 5, ARRAY[7,14,21,30,45,60,75,90], 10),
  ('HAN', 'BKK', 'Hà Nội', 'Bangkok', 'Thái Lan', 'asia', 5, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'BKK', 'TP. Hồ Chí Minh', 'Bangkok', 'Thái Lan', 'asia', 3, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'SIN', 'Hà Nội', 'Singapore', 'Singapore', 'asia', 5, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'SIN', 'TP. Hồ Chí Minh', 'Singapore', 'Singapore', 'asia', 3, ARRAY[3,7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'ICN', 'Hà Nội', 'Seoul', 'Hàn Quốc', 'asia', 5, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'ICN', 'TP. Hồ Chí Minh', 'Seoul', 'Hàn Quốc', 'asia', 5, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'TPE', 'Hà Nội', 'Đài Bắc', 'Đài Loan', 'asia', 5, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'TPE', 'TP. Hồ Chí Minh', 'Đài Bắc', 'Đài Loan', 'asia', 5, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'KUL', 'Hà Nội', 'Kuala Lumpur', 'Malaysia', 'asia', 3, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'KUL', 'TP. Hồ Chí Minh', 'Kuala Lumpur', 'Malaysia', 'asia', 3, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('HAN', 'NRT', 'Hà Nội', 'Tokyo', 'Nhật Bản', 'asia', 7, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10),
  ('SGN', 'NRT', 'TP. Hồ Chí Minh', 'Tokyo', 'Nhật Bản', 'asia', 7, ARRAY[7,14,21,28,35,42,49,56,63,70,77,84,90], 10)
ON CONFLICT (origin_code, destination_code) DO UPDATE SET
  origin_name = EXCLUDED.origin_name,
  destination_name = EXCLUDED.destination_name,
  country = EXCLUDED.country,
  region = EXCLUDED.region,
  trip_length_days = EXCLUDED.trip_length_days,
  departure_offsets_days = EXCLUDED.departure_offsets_days,
  enabled = TRUE,
  updated_at = NOW();

COMMIT;
