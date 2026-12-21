import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";
import {
  INCIDENT_LABEL,
  evaluateSmokeOutcome,
  extractLastFailedRunId,
  findPreviousCompletedRun,
} from "./production-smoke-policy.mjs";

test("quality-only warnings never fail the smoke job and emit advisory summary", () => {
  const outcome = evaluateSmokeOutcome({
    criticalChecks: [
      { name: "public-web", ok: true, detail: "HTTP 200 + CSP verified" },
      { name: "feed-snapshot", ok: true, detail: "Valid JSON envelope" },
      { name: "observed-fares", ok: true, detail: "Valid JSON envelope" },
      { name: "security-smoke", ok: true, detail: "RLS boundaries verified" },
    ],
    qualityChecks: [
      { name: "feed-deals", ok: false, detail: "healthy_empty (0 live deals)" },
      { name: "same-sha", ok: false, detail: "frontend c4da4aa != runtime f08b4b4" },
      { name: "observed-inventory", ok: false, detail: "total 120 < MIN_OBSERVED_FARES 200" },
    ],
    eventName: "schedule",
    currentRunId: "1002",
    previousRuns: [{ databaseId: 1001, status: "completed", conclusion: "success" }],
    openIssues: [],
  });

  assert.equal(outcome.criticalPassed, true);
  assert.equal(outcome.shouldFailJob, false);
  assert.equal(outcome.qualityWarnings.length, 3);
  assert.equal(outcome.issueAction.type, "none");
  assert.match(outcome.summaryMarkdown, /Quality status:\*\* WARN \(3\)/);
});

test("first scheduled critical failure opens 1 incident issue but suppresses job failure (avoids transient email spam)", () => {
  const outcome = evaluateSmokeOutcome({
    criticalChecks: [
      { name: "public-web", ok: false, detail: "curl: (28) Connection timed out" },
      { name: "feed-snapshot", ok: true, detail: "Valid JSON" },
    ],
    qualityChecks: [],
    eventName: "schedule",
    currentRunId: "2001",
    previousRuns: [{ databaseId: 2000, status: "completed", conclusion: "success" }],
    openIssues: [],
    runUrl: "https://github.com/manhtx/Sanvemaybay/actions/runs/2001",
    nowIso: "2026-12-07T10:00:00Z",
  });

  assert.equal(outcome.criticalPassed, false);
  assert.equal(outcome.consecutiveCriticalFailures, 1);
  assert.equal(outcome.shouldFailJob, false, "First transient scheduled critical failure must not trigger failure email");
  assert.equal(outcome.issueAction.type, "create");
  assert.equal(outcome.issueAction.label, INCIDENT_LABEL);
  assert.equal(extractLastFailedRunId(outcome.issueAction.body), "2001");
});

test("second consecutive scheduled critical failure updates existing incident issue and fails the job", () => {
  const outcome = evaluateSmokeOutcome({
    criticalChecks: [{ name: "public-web", ok: false, detail: "curl: (28) Connection timed out" }],
    qualityChecks: [],
    eventName: "schedule",
    currentRunId: "2002",
    // Even though run 2001 exited 0 (conclusion: success), the open incident marker records run 2001 failed critical!
    previousRuns: [
      { databaseId: 2002, status: "in_progress", conclusion: null },
      { databaseId: 2001, status: "completed", conclusion: "success" },
    ],
    openIssues: [
      {
        number: 42,
        title: "🚨 Production smoke incident: critical checks failing",
        body: "Prior incident\n<!-- smoke-last-failed-run:2001 -->",
      },
    ],
    nowIso: "2026-12-07T13:00:00Z",
  });

  assert.equal(outcome.criticalPassed, false);
  assert.equal(outcome.consecutiveCriticalFailures, 2);
  assert.equal(outcome.shouldFailJob, true, "Second consecutive critical failure must fail job");
  assert.equal(outcome.issueAction.type, "update");
  assert.equal(outcome.issueAction.issueNumber, 42);
  assert.equal(extractLastFailedRunId(outcome.issueAction.body), "2002");
});

test("manual workflow_dispatch when web is down opens 1 incident issue and fails job immediately (no false green)", () => {
  const outcome = evaluateSmokeOutcome({
    criticalChecks: [{ name: "public-web", ok: false, detail: "DNS points to 112.213.91.61 timeout" }],
    qualityChecks: [],
    eventName: "workflow_dispatch",
    currentRunId: "3001",
    previousRuns: [{ databaseId: 3000, status: "completed", conclusion: "success" }],
    openIssues: [],
  });

  assert.equal(outcome.criticalPassed, false);
  assert.equal(outcome.shouldFailJob, true, "workflow_dispatch must never produce a false-green job when critical fails");
  assert.equal(outcome.issueAction.type, "create");
});

test("recovery after outage passes job and comments + closes open production-incident issue", () => {
  const outcome = evaluateSmokeOutcome({
    criticalChecks: [
      { name: "public-web", ok: true, detail: "HTTP 200" },
      { name: "feed-snapshot", ok: true, detail: "HTTP 200 JSON" },
      { name: "observed-fares", ok: true, detail: "HTTP 200 JSON" },
      { name: "security-smoke", ok: true, detail: "PASS" },
    ],
    qualityChecks: [{ name: "feed-deals", ok: false, detail: "0 live deals (advisory)" }],
    eventName: "workflow_dispatch",
    currentRunId: "3002",
    previousRuns: [{ databaseId: 3001, status: "completed", conclusion: "failure" }],
    openIssues: [{ number: 42, title: "Incident", body: "<!-- smoke-last-failed-run:3001 -->" }],
    runUrl: "https://github.com/manhtx/Sanvemaybay/actions/runs/3002",
    nowIso: "2026-12-07T14:00:00Z",
  });

  assert.equal(outcome.criticalPassed, true);
  assert.equal(outcome.shouldFailJob, false);
  assert.equal(outcome.issueAction.type, "close");
  assert.deepEqual(outcome.issueAction.issueNumbers, [42]);
  assert.match(outcome.issueAction.comment, /recovered/);
});

test("findPreviousCompletedRun skips current run and in-progress runs", () => {
  const prev = findPreviousCompletedRun(
    [
      { databaseId: 500, status: "in_progress", conclusion: null },
      { databaseId: 499, status: "queued", conclusion: null },
      { databaseId: 498, status: "completed", conclusion: "failure" },
    ],
    "500",
  );
  assert.equal(prev?.databaseId, 498);
});

test("production-smoke.yml enforces 3-hour cron, checkout@v5, issue permissions, and two-tier policy evaluation", async () => {
  const workflow = await readFile(new URL("../.github/workflows/production-smoke.yml", import.meta.url), "utf8");
  assert.match(workflow, /cron:\s*"35 \*\/3 \* \* \*"/, "production smoke cron must run every 3 hours");
  assert.match(workflow, /actions\/checkout@v5/, "production smoke must use actions/checkout@v5");
  assert.match(workflow, /issues:\s*write/, "production smoke must grant issues: write for incident management");
  assert.match(workflow, /actions:\s*read/, "production smoke must grant actions: read for gh run list");
  assert.match(workflow, /production-smoke-policy\.mjs/, "production smoke must evaluate two-tier policy");
  assert.match(workflow, /gh run list/, "production smoke must inspect prior workflow runs");
  assert.match(workflow, /gh issue/, "production smoke must manage production-incident issues via gh issue");
});

test("a fare data outage opens one incident, keeps updating it silently, never fails the job, and closes on recovery", () => {
  const critical = [{ name: "public-web", ok: true, detail: "HTTP 200" }];
  const outage = [{ name: "fare-source-alive", ok: false, incident: true, detail: "newest fare is 4000 minutes old" }];

  const first = evaluateSmokeOutcome({ criticalChecks: critical, qualityChecks: outage, currentRunId: "1" });
  assert.equal(first.shouldFailJob, false);
  assert.equal(first.issueAction.type, "create");
  assert.match(first.issueAction.body, /4000 minutes/);
  assert.equal(extractLastFailedRunId(first.issueAction.body), null, "data outages must not count as critical failures");

  const openIssues = [{ number: 7, title: "x", body: first.issueAction.body }];
  const second = evaluateSmokeOutcome({ criticalChecks: critical, qualityChecks: outage, currentRunId: "2", openIssues });
  assert.equal(second.issueAction.type, "update");
  assert.equal(second.shouldFailJob, false);

  const recovered = evaluateSmokeOutcome({ criticalChecks: critical, qualityChecks: [{ ...outage[0], ok: true }], currentRunId: "3", openIssues });
  assert.equal(recovered.issueAction.type, "close");
});
