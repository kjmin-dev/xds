import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_LABELS } from "./labels-core.ts";
import { reasoningStepLabel } from "./reasoningStep.ts";

test("a step is read with its status between its label and its detail", () => {
  const read = (step: Parameters<typeof reasoningStepLabel>[0]) =>
    reasoningStepLabel(step, DEFAULT_LABELS);
  assert.equal(
    read({ label: "Search", status: "running", detail: "3 files" }),
    "Search, Running, 3 files",
  );
  assert.equal(read({ label: "Answer", status: "pending" }), "Answer, Pending");
  assert.equal(read({ label: "Plan", status: "done", detail: "" }), "Plan, Success");
  // Drawn as done without a status, and read as it is drawn.
  assert.equal(read({ label: "Plan" }), "Plan, Success");
});

test("the status is in the app's language", () => {
  const labels = { ...DEFAULT_LABELS, statusRunning: "Läuft" };
  assert.equal(reasoningStepLabel({ label: "Suche", status: "running" }, labels), "Suche, Läuft");
});
