import assert from "node:assert/strict";
import { test } from "node:test";
import {
  analyzeJobs,
  budgetForJob,
  budgetWarnings,
  formatDuration,
  renderSummaryMarkdown,
  type WorkflowJob,
} from "./report-timings.ts";

test("formatDuration renders seconds and minutes cleanly", () => {
  assert.equal(formatDuration(42), "42s");
  assert.equal(formatDuration(60), "1m 00s");
  assert.equal(formatDuration(305), "5m 05s");
});

test("budgetForJob matches exact jobs, web matrix jobs, and default fallback", () => {
  assert.equal(budgetForJob("Desktop (macOS)"), 420);
  assert.equal(budgetForJob("SwiftUI (macOS)"), 420);
  assert.equal(budgetForJob("Swift library (macOS)"), 480);
  assert.equal(budgetForJob("Web library (react)"), 240);
  assert.equal(budgetForJob("React Native library (expo)"), budgetForJob("React Native library"));
  assert.equal(budgetForJob("Unknown Future Job"), 360);
});

test("analyzeJobs computes queue wait, run duration, slow steps, and budget alerts", () => {
  const jobs: WorkflowJob[] = [
    {
      id: 1,
      name: "CI",
      status: "in_progress",
      conclusion: null,
      created_at: "2026-12-05T00:00:00Z",
      started_at: "2026-12-05T00:00:02Z",
      completed_at: null,
    },
    {
      id: 2,
      name: "SwiftUI (macOS)",
      status: "completed",
      conclusion: "success",
      created_at: "2026-12-05T00:00:00Z",
      started_at: "2026-12-05T00:04:00Z",
      completed_at: "2026-12-05T00:13:00Z",
      steps: [
        {
          name: "Run mise run check:swift",
          status: "completed",
          conclusion: "success",
          started_at: "2026-12-05T00:04:10Z",
          completed_at: "2026-12-05T00:12:50Z",
        },
        {
          name: "Run actions/checkout@v7",
          status: "completed",
          conclusion: "success",
          started_at: "2026-12-05T00:04:00Z",
          completed_at: "2026-12-05T00:04:05Z",
        },
      ],
    },
    {
      id: 3,
      name: "Electron",
      status: "completed",
      conclusion: "skipped",
      created_at: "2026-12-05T00:00:00Z",
      started_at: "2026-12-05T00:00:00Z",
      completed_at: "2026-12-05T00:00:00Z",
    },
  ];

  const timings = analyzeJobs(jobs);
  assert.equal(timings.length, 1);
  const swift = timings[0];
  assert.ok(swift);
  assert.equal(swift.queueSec, 240);
  assert.equal(swift.runSec, 540);
  assert.equal(swift.overRunBudget, true);
  assert.equal(swift.overQueueBudget, true);
  assert.deepEqual(swift.slowSteps, [{ name: "Run mise run check:swift", seconds: 520 }]);

  const warnings = budgetWarnings(timings);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0] ?? "", /SwiftUI \(macOS\).*9m 00s.*7m 00s/);
  assert.match(warnings[1] ?? "", /waited 4m 00s/);

  const summary = renderSummaryMarkdown(timings);
  assert.match(summary, /OVER RUN BUDGET, QUEUE DELAY/);
  assert.match(summary, /Run mise run check:swift \(8m 40s\)/);
});
