import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const INCIDENT_LABEL = "production-incident";
export const LAST_FAILED_RUN_MARKER_PREFIX = "<!-- smoke-last-failed-run:";

export function extractLastFailedRunId(issueBody) {
  if (typeof issueBody !== "string") return null;
  const match = issueBody.match(/<!--\s*smoke-last-failed-run:(\d+)\s*-->/);
  return match ? match[1] : null;
}

export function findPreviousCompletedRun(runs, currentRunId) {
  if (!Array.isArray(runs)) return null;
  const currentStr = currentRunId != null ? String(currentRunId) : "";
  for (const run of runs) {
    if (!run || typeof run !== "object") continue;
    const id = run.databaseId != null ? String(run.databaseId) : "";
    if (id && id === currentStr) continue;
    if (run.status && run.status !== "completed") continue;
    return run;
  }
  return null;
}

export function formatSmokeSummaryMarkdown({
  criticalChecks = [],
  qualityChecks = [],
  eventName = "schedule",
  consecutiveCriticalFailures = 0,
  shouldFailJob = false,
  incidentAction = "none",
}) {
  const criticalFailures = criticalChecks.filter((item) => !item.ok);
  const qualityWarnings = qualityChecks.filter((item) => !item.ok);

  const lines = [
    "## FlyCheap Production Smoke Summary",
    "",
    `- **Trigger:** \`${eventName}\``,
    `- **Critical status:** ${criticalFailures.length === 0 ? "PASS" : `FAIL (${criticalFailures.length})`}`,
    `- **Quality status:** ${qualityWarnings.length === 0 ? "PASS" : `WARN (${qualityWarnings.length})`}`,
    `- **Consecutive critical failures:** ${consecutiveCriticalFailures}`,
    `- **Incident action:** \`${incidentAction}\``,
    `- **Job exit:** ${shouldFailJob ? "FAIL (exit 1)" : "PASS (exit 0)"}`,
    "",
    "### 1. Critical Checks (gate job & incident state)",
    "",
    "| Check | Result | Detail |",
    "|---|---|---|",
    ...criticalChecks.map(
      (item) => `| ${item.name} | ${item.ok ? "PASS" : "FAIL"} | ${String(item.detail ?? "").replace(/\|/g, "\\|")} |`,
    ),
    "",
    "### 2. Quality Checks (advisory only — summary & warnings)",
    "",
    "| Check | Result | Detail |",
    "|---|---|---|",
    ...qualityChecks.map(
      (item) => `| ${item.name} | ${item.ok ? "OK" : "WARN"} | ${String(item.detail ?? "").replace(/\|/g, "\\|")} |`,
    ),
    "",
  ];

  return lines.join("\n");
}

export function buildIncidentIssueBody({
  criticalFailures,
  qualityWarnings,
  currentRunId,
  runUrl,
  timestampIso,
  consecutiveCriticalFailures,
}) {
  const runIdStr = String(currentRunId ?? "unknown");
  const lines = [
    "## Production Smoke Critical Incident",
    "",
    `- **Last observed at (UTC):** ${timestampIso}`,
    `- **Consecutive critical failures:** ${consecutiveCriticalFailures}`,
    `- **Latest run:** ${runUrl ? `[Run #${runIdStr}](${runUrl})` : `Run #${runIdStr}`}`,
    "",
    ...(criticalFailures.length > 0
      ? ["### Failing Critical Checks", ...criticalFailures.map((item) => `- **${item.name}**: ${item.detail}`)]
      : ["### Fare data outage", "The site is up, but it has no fresh fares to show."]),
  ];

  if (qualityWarnings.length > 0) {
    lines.push("", "### Active Quality Warnings", ...qualityWarnings.map((item) => `- **${item.name}**: ${item.detail}`));
  }

  lines.push(
    "",
    "---",
    "_This issue is automatically maintained by `.github/workflows/production-smoke.yml` and will close automatically once all critical checks pass._",
  );
  // Only critical failures count towards "two in a row".
  if (criticalFailures.length > 0) lines.push(`${LAST_FAILED_RUN_MARKER_PREFIX}${runIdStr} -->`);

  return lines.join("\n");
}

/**
 * Quality checks marked `incident` are real outages for users (no fresh fares),
 * so they own the single incident issue. They never fail the job: a red run
 * every few hours is noise, one open issue is a signal.
 */
export function evaluateSmokeOutcome({
  criticalChecks = [],
  qualityChecks = [],
  eventName = "schedule",
  currentRunId = "",
  previousRuns = [],
  openIssues = [],
  runUrl = "",
  nowIso = new Date().toISOString(),
}) {
  const criticalFailures = criticalChecks.filter((item) => !item.ok);
  const qualityWarnings = qualityChecks.filter((item) => !item.ok);
  const criticalPassed = criticalFailures.length === 0;
  const dataIncidents = qualityWarnings.filter((item) => item.incident === true);

  const prevRun = findPreviousCompletedRun(previousRuns, currentRunId);
  const prevRunId = prevRun?.databaseId != null ? String(prevRun.databaseId) : null;

  const openIncident = Array.isArray(openIssues) && openIssues.length > 0 ? openIssues[0] : null;
  const markerRunId = openIncident ? extractLastFailedRunId(openIncident.body) : null;

  const previousCriticalFailed = Boolean(
    (prevRun && prevRun.conclusion === "failure") ||
      (prevRunId && markerRunId && prevRunId === markerRunId) ||
      (openIncident && prevRun === null && markerRunId && markerRunId !== String(currentRunId)),
  );

  if (criticalPassed) {
    const incidentBody = dataIncidents.length > 0
      ? buildIncidentIssueBody({
          criticalFailures: [],
          qualityWarnings,
          currentRunId,
          runUrl,
          timestampIso: nowIso,
          consecutiveCriticalFailures: 0,
        })
      : "";
    const issueAction = dataIncidents.length > 0
      ? openIncident
        ? { type: "update", issueNumber: openIncident.number, body: incidentBody }
        : {
            type: "create",
            title: "🚨 Farely: nguồn giá vé đang ngừng cập nhật",
            label: INCIDENT_LABEL,
            body: incidentBody,
          }
      : openIncident
      ? {
          type: "close",
          issueNumbers: openIssues.map((issue) => issue.number),
          comment: `✅ Production smoke critical checks recovered at ${nowIso}${
            runUrl ? ` ([Run #${currentRunId}](${runUrl}))` : ""
          }. Closing incident automatically.`,
        }
      : { type: "none" };

    return {
      criticalPassed: true,
      criticalFailures,
      qualityWarnings,
      consecutiveCriticalFailures: 0,
      previousCriticalFailed,
      shouldFailJob: false,
      issueAction,
      summaryMarkdown: formatSmokeSummaryMarkdown({
        criticalChecks,
        qualityChecks,
        eventName,
        consecutiveCriticalFailures: 0,
        shouldFailJob: false,
        incidentAction: issueAction.type,
      }),
    };
  }

  const consecutiveCriticalFailures = previousCriticalFailed ? 2 : 1;
  // Manual workflow_dispatch never produces a false-green job when critical checks fail.
  // Scheduled runs fail the job only on 2+ consecutive critical failures to prevent single-blip email spam.
  const shouldFailJob = eventName === "workflow_dispatch" || consecutiveCriticalFailures >= 2;

  const body = buildIncidentIssueBody({
    criticalFailures,
    qualityWarnings,
    currentRunId,
    runUrl,
    timestampIso: nowIso,
    consecutiveCriticalFailures,
  });

  const issueAction = openIncident
    ? {
        type: "update",
        issueNumber: openIncident.number,
        body,
      }
    : {
        type: "create",
        title: "🚨 Production smoke incident: critical checks failing",
        label: INCIDENT_LABEL,
        body,
      };

  return {
    criticalPassed: false,
    criticalFailures,
    qualityWarnings,
    consecutiveCriticalFailures,
    previousCriticalFailed,
    shouldFailJob,
    issueAction,
    summaryMarkdown: formatSmokeSummaryMarkdown({
      criticalChecks,
      qualityChecks,
      eventName,
      consecutiveCriticalFailures,
      shouldFailJob,
      incidentAction: issueAction.type,
    }),
  };
}

function readJsonLines(filePath) {
  if (!filePath || !existsSync(filePath)) return [];
  return readFileSync(filePath, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function readJsonFileSafe(filePath, fallback) {
  if (!filePath || !existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const criticalChecks = readJsonLines(process.env.SMOKE_CRITICAL_FILE || "/tmp/smoke-critical.jsonl");
  const qualityChecks = readJsonLines(process.env.SMOKE_QUALITY_FILE || "/tmp/smoke-quality.jsonl");
  const previousRuns = readJsonFileSafe(process.env.SMOKE_PREV_RUNS_FILE || "/tmp/smoke-prev-runs.json", []);
  const openIssues = readJsonFileSafe(process.env.SMOKE_OPEN_ISSUES_FILE || "/tmp/smoke-open-issues.json", []);
  const eventName = process.env.GITHUB_EVENT_NAME || "schedule";
  const currentRunId = process.env.GITHUB_RUN_ID || "";
  const repo = process.env.GITHUB_REPOSITORY || "";
  const serverUrl = process.env.GITHUB_SERVER_URL || "https://github.com";
  const runUrl = repo && currentRunId ? `${serverUrl}/${repo}/actions/runs/${currentRunId}` : "";

  const outcome = evaluateSmokeOutcome({
    criticalChecks,
    qualityChecks,
    eventName,
    currentRunId,
    previousRuns,
    openIssues,
    runUrl,
  });

  for (const warning of outcome.qualityWarnings) {
    console.log(`::warning title=Smoke Quality (${warning.name})::${warning.detail}`);
  }

  if (!outcome.criticalPassed && !outcome.shouldFailJob) {
    console.log(
      `::warning title=Transient Critical Smoke Failure (1/2)::Suppressing job failure on first scheduled critical failure; incident issue ${outcome.issueAction.type}d.`,
    );
  }

  if (outcome.criticalFailures.length > 0 && outcome.shouldFailJob) {
    for (const failure of outcome.criticalFailures) {
      console.log(`::error title=Smoke Critical (${failure.name})::${failure.detail}`);
    }
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${outcome.summaryMarkdown}\n`, "utf8");
  }

  const decisionOut = process.env.SMOKE_DECISION_OUT || "/tmp/smoke-decision.json";
  writeFileSync(decisionOut, JSON.stringify(outcome, null, 2), "utf8");
  console.log(outcome.summaryMarkdown);
}
