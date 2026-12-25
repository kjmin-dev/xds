// Summarizes GitHub Actions job queue waits, execution durations, and slow steps at the end of a
// CI run, writing a Markdown table to `$GITHUB_STEP_SUMMARY` and emitting `::warning::`
// annotations whenever a job exceeds its execution or queue-wait budget.
//
//   node tools/ci/src/report-timings.ts

import { appendFileSync } from "node:fs";

export type WorkflowStep = {
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string | null;
  completed_at: string | null;
};

export type WorkflowJob = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  steps?: WorkflowStep[];
};

export type JobTiming = {
  name: string;
  conclusion: string;
  queueSec: number;
  runSec: number;
  totalSec: number;
  budgetSec: number;
  overRunBudget: boolean;
  overQueueBudget: boolean;
  slowSteps: { name: string; seconds: number }[];
};

/** Max expected queue wait (seconds) before flagging runner-pool starvation on a PR. */
export const QUEUE_BUDGET_SECONDS = 180;

/** Steps at or above this threshold (seconds) are called out in the summary table. */
export const SLOW_STEP_THRESHOLD_SECONDS = 60;

/**
 * Per-job execution budgets in seconds (excluding runner queue wait). Exceeding a budget emits a
 * visible `::warning::` on the PR Checks tab so regressions are caught before merge.
 */
export const JOB_BUDGET_SECONDS: Record<string, number> = {
  Plan: 60,
  "Generated code, workflows and sorted lists": 90,
  "Documentation site": 120,
  Electron: 180,
  "CLI and npm packages": 180,
  Kotlin: 240,
  Rust: 240,
  "A2UI extension": 240,
  Tauri: 360,
  TypeScript: 360,
  "Web previews": 300,
  "Flutter (Android and widget goldens)": 360,
  "CLI (windows-latest)": 360,
  "React Native library": 360,
  "Web library": 240,
  "Compose library": 360,
  "Desktop (macOS)": 420,
  "SwiftUI (macOS)": 420,
  "Swift library (macOS)": 480,
  "Flutter library": 480,
};

const DEFAULT_JOB_BUDGET_SECONDS = 360;

export function budgetForJob(name: string): number {
  if (name in JOB_BUDGET_SECONDS) return JOB_BUDGET_SECONDS[name] ?? DEFAULT_JOB_BUDGET_SECONDS;
  // A job split over a matrix has its part in parentheses, and the budget of the whole.
  const whole = name.replace(/ \([^()]+\)$/, "");
  if (whole in JOB_BUDGET_SECONDS) return JOB_BUDGET_SECONDS[whole] ?? DEFAULT_JOB_BUDGET_SECONDS;
  return DEFAULT_JOB_BUDGET_SECONDS;
}

function diffSeconds(start: string | null | undefined, end: string | null | undefined): number {
  if (!start || !end) return 0;
  const delta = Math.round((Date.parse(end) - Date.parse(start)) / 1000);
  return Number.isFinite(delta) && delta > 0 ? delta : 0;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, "0")}s` : `${secs}s`;
}

export function analyzeJobs(jobs: WorkflowJob[]): JobTiming[] {
  return jobs
    .filter((job) => job.name !== "CI" && job.conclusion !== "skipped")
    .map((job) => {
      const queueSec = diffSeconds(job.created_at, job.started_at);
      const runSec = diffSeconds(job.started_at, job.completed_at);
      const totalSec = diffSeconds(job.created_at, job.completed_at) || queueSec + runSec;
      const budgetSec = budgetForJob(job.name);
      const slowSteps = (job.steps ?? [])
        .filter((step) => step.conclusion !== "skipped")
        .map((step) => ({
          name: step.name,
          seconds: diffSeconds(step.started_at, step.completed_at),
        }))
        .filter((step) => step.seconds >= SLOW_STEP_THRESHOLD_SECONDS)
        .sort((a, b) => b.seconds - a.seconds);

      return {
        name: job.name,
        conclusion: job.conclusion ?? job.status,
        queueSec,
        runSec,
        totalSec,
        budgetSec,
        overRunBudget: runSec > budgetSec,
        overQueueBudget: queueSec > QUEUE_BUDGET_SECONDS,
        slowSteps,
      };
    })
    .sort((a, b) => b.totalSec - a.totalSec);
}

export function budgetWarnings(timings: JobTiming[]): string[] {
  const warnings: string[] = [];
  for (const job of timings) {
    if (job.overRunBudget) {
      const top = job.slowSteps[0];
      const detail = top ? ` (slowest step: "${top.name}" at ${formatDuration(top.seconds)})` : "";
      warnings.push(
        `CI timing regression: "${job.name}" ran for ${formatDuration(job.runSec)}, exceeding its ${formatDuration(job.budgetSec)} budget${detail}.`,
      );
    }
    if (job.overQueueBudget) {
      warnings.push(
        `CI runner queue delay: "${job.name}" waited ${formatDuration(job.queueSec)} in queue (budget ${formatDuration(QUEUE_BUDGET_SECONDS)}).`,
      );
    }
  }
  return warnings;
}

export function renderSummaryMarkdown(timings: JobTiming[]): string {
  const lines = [
    "### CI Timing & Budget Report",
    "",
    "| Job | Queue | Run | Total | Budget | Status | Slowest step (≥ 60s) |",
    "| --- | ---: | ---: | ---: | ---: | --- | --- |",
  ];
  for (const job of timings) {
    const flags: string[] = [];
    if (job.overRunBudget) flags.push("OVER RUN BUDGET");
    if (job.overQueueBudget) flags.push("QUEUE DELAY");
    const status = flags.length > 0 ? `⚠️ ${flags.join(", ")}` : "OK";
    const top = job.slowSteps[0];
    const slowest = top ? `${top.name} (${formatDuration(top.seconds)})` : "—";
    lines.push(
      `| ${job.name} | ${formatDuration(job.queueSec)} | ${formatDuration(job.runSec)} | ${formatDuration(job.totalSec)} | ${formatDuration(job.budgetSec)} | ${status} | ${slowest} |`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

async function fetchRunJobs(
  repository: string,
  runId: string,
  token: string,
): Promise<WorkflowJob[]> {
  const all: WorkflowJob[] = [];
  for (let page = 1; page <= 5; page++) {
    const response = await fetch(
      `https://api.github.com/repos/${repository}/actions/runs/${runId}/jobs?per_page=100&page=${page}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
      },
    );
    if (!response.ok) {
      throw new Error(`GitHub API returned ${response.status} while reading run ${runId} jobs`);
    }
    const payload = (await response.json()) as { jobs?: WorkflowJob[] };
    const batch = payload.jobs ?? [];
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

if (import.meta.main) {
  const repository = process.env.GITHUB_REPOSITORY;
  const runId = process.env.GITHUB_RUN_ID;
  const token = process.env.GITHUB_TOKEN;
  if (!repository || !runId || !token) {
    console.log(
      "Skipping CI timing report (GITHUB_REPOSITORY, GITHUB_RUN_ID, or GITHUB_TOKEN missing).",
    );
    process.exit(0);
  }

  const jobs = await fetchRunJobs(repository, runId, token);
  const timings = analyzeJobs(jobs);
  const markdown = renderSummaryMarkdown(timings);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    appendFileSync(summaryPath, `\n${markdown}`);
  } else {
    console.log(markdown);
  }
  for (const warning of budgetWarnings(timings)) {
    console.log(`::warning::${warning}`);
  }
}
