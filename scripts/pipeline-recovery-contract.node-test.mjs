import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";

test("NODE PIPE-01 & PIPE-02: fast-flights-worker separates lifecycle status from health_status and emits typed window outcomes", async () => {
  const workerCode = await readFile(new URL("../scripts/fast-flights-worker.py", import.meta.url), "utf8");
  // scan_status must not be assigned "partial"
  assert.equal(
    workerCode.includes('scan_status = "partial"'),
    false,
    "scan_status must never be assigned 'partial' because scan_runs constraint only permits ('running', 'completed', 'failed')",
  );
  // health_status must be present in scan_body
  assert.ok(workerCode.includes('"health_status": health_status'), "health_status must be sent in scan_runs payload");
  // typed window outcomes must be collected
  assert.ok(workerCode.includes('"window_outcomes"'), "worker must collect typed window_outcomes");
  assert.ok(workerCode.includes('"PARSER_SCHEMA_DRIFT"'), "worker must classify PARSER_SCHEMA_DRIFT");
  assert.ok(workerCode.includes('"RATE_LIMITED"'), "worker must classify RATE_LIMITED");
});

test("NODE PIPE-01: migration 20261007000200 defines health_status column and updates operational_scan_health view", async () => {
  const migration = await readFile(
    new URL("../supabase/migrations/20261007000200_scan_runs_health_status.sql", import.meta.url),
    "utf8",
  );
  assert.ok(migration.includes("ALTER TABLE public.scan_runs"), "Migration must alter scan_runs");
  assert.ok(migration.includes("ADD COLUMN IF NOT EXISTS health_status TEXT"), "Migration must add health_status column");
  assert.ok(migration.includes("runs.health_status"), "operational_scan_health view must project health_status");
});

test("NODE PIPE-03: analyze-price enforces bounded compute envelope and bulk upserts", async () => {
  const code = await readFile(new URL("../supabase/functions/analyze-price/index.ts", import.meta.url), "utf8");
  assert.ok(code.includes("maxObservations = Math.min(500"), "analyze-price must cap max_observations at 500");
  assert.ok(code.includes("dealsToUpsert.push(deal)"), "analyze-price must collect deals for bulk upsert");
  assert.ok(code.includes(".upsert(dealsToUpsert"), "analyze-price must execute bulk upsert on deals");
  assert.ok(code.includes(".upsert(snapshotsToUpsert"), "analyze-price must execute bulk upsert on snapshots");
  assert.ok(code.includes("analyzer_run_id: runId"), "analyze-price must return analyzer_run_id telemetry");
});

test("NODE PIPE-04: orchestrate-analyzer fails closed on unexhausted source records", async () => {
  const orchestrator = await readFile(new URL("../scripts/orchestrate-analyzer.mjs", import.meta.url), "utf8");
  assert.ok(orchestrator.includes("max_observations: 300"), "orchestrator must pass bounded 300 max_observations");
  assert.ok(orchestrator.includes("process.exit(1)"), "orchestrator must exit with failure code when records remain");
  assert.equal(
    orchestrator.includes("console.warn(`Analyzer reached batch limit"),
    false,
    "orchestrator must never warn and exit cleanly on partial continuation",
  );
});

test("NODE CP-01 & CP-02: control plane evaluates proof dynamically and maintains truthful mission state", async () => {
  const generator = await readFile(
    new URL("../scripts/generate-convergence-artifacts.mjs", import.meta.url),
    "utf8",
  );
  assert.equal(
    generator.includes("const PROVEN_GATES = new Set("),
    false,
    "generate-convergence-artifacts.mjs must not contain hard-coded PROVEN_GATES set",
  );
  assert.ok(
    generator.includes("PROOF_INDEX.json"),
    "generate-convergence-artifacts.mjs must read proof dynamically from PROOF_INDEX.json",
  );

  const scorecard = JSON.parse(
    await readFile(new URL("../docs/convergence/FINAL_SCORECARD.json", import.meta.url), "utf8"),
  );
  if (scorecard.unresolved_p0 > 0) {
    assert.equal(
      scorecard.mission_state,
      "EXECUTING",
      "mission_state must be EXECUTING while unresolved_p0 is greater than zero",
    );
  }
});

test("NODE PIPE-05: discovery pipeline workflow enforces hourly schedule, non-cancellation concurrency, sequential execution stages, and internal authentication", async () => {
  const workflow = await readFile(
    new URL("../.github/workflows/fast-flights-pipeline.yml", import.meta.url),
    "utf8",
  );
  // Hourly cron schedule
  assert.match(workflow, /cron:\s*"17 \* \* \* \*"/, "fast-flights pipeline must pin hourly cron schedule at minute 17");

  // Concurrency controls
  assert.match(workflow, /concurrency:\s*\n\s*group:\s*flycheap-fast-flights-pipeline/, "fast-flights pipeline must isolate concurrency group");
  assert.match(workflow, /cancel-in-progress:\s*false/, "fast-flights pipeline must never cancel in-progress pipeline runs");

  // Stage 1: Discovery worker
  assert.match(workflow, /name:\s*Discover and ingest indicative observations[\s\S]*run:\s*python scripts\/fast-flights-worker\.py/, "pipeline must execute discovery worker");

  // Stage 2: Price analyzer
  assert.match(workflow, /name:\s*Analyze eligible provider observations[\s\S]*node scripts\/orchestrate-analyzer\.mjs\n\s*mkdir[\s\S]*name:\s*Save completed analyzer checkpoint/, "pipeline must advance the checkpoint only after analysis succeeds");
  assert.match(workflow, /publish:[\s\S]*actions\/cache\/restore@v4[\s\S]*ANALYZER_SINCE_TIMESTAMP/);

  // Stage 3: Read-model refresh
  assert.match(workflow, /name:\s*Refresh precomputed observed-fare read model[\s\S]*refresh-observed-fares/, "pipeline must trigger refresh-observed-fares");

  // Stage 4: Feed snapshot refresh
  assert.match(workflow, /name:\s*Refresh public feed snapshot[\s\S]*?python scripts\/refresh-feed-snapshot\.py/, "pipeline must refresh feed snapshot");

  // Stage 5: Bounded data retention
  assert.match(workflow, /name:\s*Apply bounded data retention[\s\S]*retention-cleanup/, "pipeline must trigger retention-cleanup");

  // Internal function secret passed for authenticated edge functions
  assert.match(workflow, /-H "x-internal-secret: \$INTERNAL_FUNCTION_SECRET"/, "pipeline must authenticate edge functions with x-internal-secret");
  assert.match(workflow, /--connect-timeout 15 --max-time 180/, "pipeline curl requests must bound connection and maximum time");
});

test("NODE PIPE-06: pipeline workflow timeout budget, python runtime version, worker dependencies, and telemetry bindings", async () => {
  const workflow = await readFile(
    new URL("../.github/workflows/fast-flights-pipeline.yml", import.meta.url),
    "utf8",
  );

  // Job execution timeout
  assert.match(workflow, /timeout-minutes:\s*30/, "fast-flights pipeline must specify explicit 30-minute timeout budget");

  // Python runtime and setup action
  assert.match(workflow, /actions\/checkout@v5/, "fast-flights pipeline must pin actions/checkout@v5");
  assert.match(workflow, /actions\/setup-python@v6/, "fast-flights pipeline must pin actions/setup-python@v6");
  assert.match(workflow, /python-version:\s*"3\.12"/, "fast-flights pipeline must specify Python 3.12 runtime");

  // Worker dependencies
  assert.match(workflow, /fast-flights==3\.1\.0/, "fast-flights pipeline must pin fast-flights==3.1.0");
  assert.match(workflow, /typing_extensions>=4\.12\.0/, "fast-flights pipeline must pin typing_extensions");

  // Telemetry run id format
  assert.match(workflow, /FLYCHEAP_RUN_ID:\s*github-\$\{\{\s*github\.run_id\s*\}\}-\$\{\{\s*github\.run_attempt\s*\}\}/, "pipeline must format stable telemetry run id");

  // Micro-benchmark: 10,000 pipeline contract validations under 50ms
  const start = performance.now();
  for (let i = 0; i < 10_000; i++) {
    const hasTimeout = workflow.includes("timeout-minutes: 30");
    const hasPy312 = workflow.includes('python-version: "3.12"');
    assert.equal(hasTimeout && hasPy312, true);
  }
  const duration = performance.now() - start;
  assert.ok(duration < 50, `10,000 pipeline contract validations took ${duration.toFixed(2)}ms, expected < 50ms`);
});
