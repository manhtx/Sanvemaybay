import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireInternalSecret } from "../_shared/internal-auth.ts";
import { approvedBookingHosts, isApprovedHttpsUrl } from "../_shared/live-deal.ts";
import { dropSupersededFares, observedFareDedupeKey, scoreObservedFaresWithTelemetry } from "../_shared/observed-fares.ts";
import { operationalFields, operationalHeaders, requestId, safeOperationalErrorCode } from "../_shared/observability.ts";

const jsonHeaders = { "Content-Type": "application/json" };

function response(body: unknown, id: string, status = 200) {
  const payload = body && typeof body === "object" && !Array.isArray(body)
    ? { ...body as Record<string, unknown>, ...operationalFields(id) }
    : body;
  return new Response(JSON.stringify(payload), { status, headers: { ...jsonHeaders, ...operationalHeaders(id) } });
}

Deno.serve(async (request) => {
  const id = requestId(request);
  if (request.method !== "POST") return response({ error: "Method not allowed" }, id, 405);
  const unauthorized = requireInternalSecret(request);
  if (unauthorized) return unauthorized;

  const service = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const hosts = approvedBookingHosts(Deno.env.get("APPROVED_BOOKING_HOSTS"));
  const now = new Date();
  const candidateCutoff48h = new Date(now.getTime() - 48 * 3_600_000).toISOString();
  const historyCutoff90d = new Date(now.getTime() - 90 * 86_400_000).toISOString();
  const today = now.toISOString().slice(0, 10);

  try {
    const rawFlights: Record<string, unknown>[] = [];
    const batchSize = 1000;
    const hardSafetyLimit = 50_000;
    let isPartialDegraded = false;
    let lastTimestamp: string | null = null;
    let lastId: string | null = null;

    // 1. Candidate fares observed within 48 hours (keyset pagination on (timestamp, id))
    while (true) {
      let query = service.from("flights")
        .select("id,scan_run_id,origin,origin_code,destination,destination_code,country,region,price,currency,date,return_date,airline,airline_code,flight_number,stops,duration,booking_url,source,link_kind,timestamp")
        .eq("link_kind", "indicative")
        .gte("timestamp", candidateCutoff48h)
        .gte("date", today)
        .order("timestamp", { ascending: false })
        .order("id", { ascending: false })
        .limit(batchSize);

      if (lastTimestamp && lastId) {
        query = query.or(`timestamp.lt.${lastTimestamp},and(timestamp.eq.${lastTimestamp},id.lt.${lastId})`);
      }

      const { data, error } = await query;
      if (error) throw error;
      if (!data || data.length === 0) break;

      rawFlights.push(...data);
      const lastRow = data[data.length - 1];
      lastTimestamp = String(lastRow.timestamp);
      lastId = String(lastRow.id);

      if (data.length < batchSize) break;
      if (rawFlights.length >= hardSafetyLimit) {
        isPartialDegraded = true;
        break;
      }
    }

    // 2. Load 90-day canonical historical observations for time-series baseline calculation
    const historicalRows: Record<string, unknown>[] = [];
    let histOffset = 0;
    const histMax = 40_000;
    while (historicalRows.length < histMax) {
      const { data: histBatch, error: histError } = await service
        .from("fare_observations")
        .select("scan_run_id,observed_at,origin_airport,destination_airport,depart_local_date,return_local_date,price,stops,duration_minutes,airline_code,provider")
        .gte("observed_at", historyCutoff90d)
        .order("observed_at", { ascending: false })
        .range(histOffset, histOffset + batchSize - 1);

      if (histError || !histBatch || histBatch.length === 0) break;
      historicalRows.push(...(histBatch as Record<string, unknown>[]));
      if (histBatch.length < batchSize) break;
      histOffset += batchSize;
    }

    const currentFlights = dropSupersededFares(rawFlights);
    let urlRejected = 0;
    const valid = currentFlights.filter((row) => {
      if (!isApprovedHttpsUrl(String(row.booking_url ?? ""), hosts)) {
        urlRejected++;
        return false;
      }
      return String(row.duration ?? "").trim().length > 0;
    });

    const { fares: scored, rejectionCounts } = scoreObservedFaresWithTelemetry(valid, {
      now,
      historicalRows,
    });
    const combinedRejections = {
      ...rejectionCounts,
      unapproved_url_or_missing_duration: urlRejected + (currentFlights.length - urlRejected - valid.length),
      superseded_by_newer_scan: rawFlights.length - currentFlights.length,
    };
    console.log(JSON.stringify({
      event: "observed_fare_scoring_completed",
      request_id: id,
      raw_candidates_48h: rawFlights.length,
      historical_rows_90d: historicalRows.length,
      scored_deduped_rows: scored.length,
      rejection_counts: combinedRejections,
    }));

    const refreshedAt = now.toISOString();

    // 3. Atomic generation semantics: write candidate generation
    const candidateGenerationId = crypto.randomUUID();
    const buildSnapshots = (includePhase2Columns: boolean) =>
      scored.map((row) => {
        const rowKey = observedFareDedupeKey(row);
        const baseSnapshot: Record<string, unknown> = {
          dedupe_key: `${candidateGenerationId}:${rowKey}`,
          generation_id: candidateGenerationId,
          observation_id: row.id,
          origin: row.origin,
          origin_code: row.origin_code,
          destination: row.destination,
          destination_code: row.destination_code,
          country: row.country,
          region: row.region,
          price: row.price,
          currency: row.currency,
          depart_date: row.date,
          return_date: row.return_date,
          airline: row.airline,
          airline_code: row.airline_code,
          flight_number: row.flight_number,
          stops: row.stops,
          duration: row.duration,
          booking_url: row.booking_url,
          source: row.source,
          link_kind: "indicative",
          observed_at: row.timestamp,
          baseline_price: row.baseline_price,
          discount_percent: row.discount_percent,
          sample_size: row.sample_size,
          percentile: row.percentile,
          deal_score: row.deal_score,
          deal_label: row.deal_label,
          confidence_percent: row.confidence_percent,
          confidence_level: row.confidence_level,
          discount_strength: row.discount_strength,
          algorithm_version: row.algorithm_version,
          refreshed_at: refreshedAt,
        };
        if (includePhase2Columns) {
          baseSnapshot.needs_verification = row.needs_verification;
          baseSnapshot.historical_days = row.historical_days;
          baseSnapshot.flight_numbers = row.flight_numbers;
        }
        return baseSnapshot;
      });

    let snapshots = buildSnapshots(true);
    let useLegacySchema = false;

    for (let index = 0; index < snapshots.length; index += 500) {
      const { error: upsertError } = await service.from("observed_fare_snapshots")
        .upsert(snapshots.slice(index, index + 500), { onConflict: "dedupe_key" });
      if (upsertError) {
        if (!useLegacySchema && /needs_verification|historical_days|flight_numbers/i.test(upsertError.message ?? "")) {
          useLegacySchema = true;
          snapshots = buildSnapshots(false);
          index = -500;
          continue;
        }
        throw upsertError;
      }
    }

    // 4. Transactionally switch active generation ONLY if candidate generation is complete, non-degraded, and valid
    if (!isPartialDegraded && snapshots.length > 0) {
      const { error: rpcError } = await service.rpc("publish_observed_generation", {
        p_generation_id: candidateGenerationId,
        p_row_count: snapshots.length,
        p_published_at: refreshedAt,
      });

      if (rpcError) {
        // Fail closed (S17 / A08): Never fall back to direct pointer update.
        console.error("Publication RPC failed:", rpcError.message);
        throw new Error(`Generation publication failed: ${rpcError.message}`);
      }
    } else if (isPartialDegraded) {
      try {
        await service.from("observed_fare_snapshots")
          .delete()
          .eq("generation_id", candidateGenerationId);
      } catch {
        // Ignore cleanup errors
      }
    }

    return response({
      status: isPartialDegraded ? "partial_degraded" : "completed",
      raw_rows_consumed: rawFlights.length,
      historical_rows_90d: historicalRows.length,
      valid_rows: valid.length,
      deduped_rows: scored.length,
      snapshot_rows: snapshots.length,
      rejection_counts: combinedRejections,
      generation_id: candidateGenerationId,
      algorithm_version: snapshots[0]?.algorithm_version ?? null,
      refreshed_at: refreshedAt,
    }, id);
  } catch (error) {
    console.error(JSON.stringify({ event: "observed_fare_refresh_failed", request_id: id, release_sha: Deno.env.get("DEPLOYED_COMMIT") ?? "unknown", error_code: safeOperationalErrorCode(error) }));
    return response({ error: "Observed fare snapshot refresh failed" }, id, 500);
  }
});
