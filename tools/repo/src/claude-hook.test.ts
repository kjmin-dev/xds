import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import {
  evaluateBash,
  evaluatePrefixEdit,
  evaluatePreToolUse,
  evaluateRead,
  formatHookOutput,
} from "./claude-hook.ts";

const root = join(import.meta.dirname, "../../..");

test("evaluateRead blocks unpaginated full reads of huge files and allows paginated slices", () => {
  const full = evaluateRead({ file_path: join(root, "design/components.json") }, root);
  assert.equal(full.action, "deny");
  if (full.action === "deny") assert.match(full.reason, /xds -- components/);

  const tooBigLimit = evaluateRead(
    { file_path: join(root, "design/components.json"), offset: 1, limit: 500 },
    root,
  );
  assert.equal(tooBigLimit.action, "deny");

  const paginated = evaluateRead(
    { file_path: join(root, "design/components.json"), offset: 1, limit: 120 },
    root,
  );
  assert.equal(paginated.action, "allow");

  const lock = evaluateRead({ file_path: join(root, "pnpm-lock.yaml") }, root);
  assert.equal(lock.action, "deny");

  const normal = evaluateRead({ file_path: join(root, "packages/ui/src/Button.tsx") }, root);
  assert.equal(normal.action, "allow");

  const external = evaluateRead({ file_path: "/tmp/design/components.json" }, root);
  assert.equal(external.action, "allow");
});

test("evaluateBash blocks TTL-breaking polling loops and unfiltered huge-file cat", () => {
  assert.equal(
    evaluateBash({ command: "until grep -q DONE /tmp/out; do sleep 5; done" }).action,
    "deny",
  );
  assert.equal(evaluateBash({ command: "while true; do sleep 10; done" }).action, "deny");
  assert.equal(evaluateBash({ command: "sleep 120 && echo done" }).action, "deny");
  assert.equal(evaluateBash({ command: "sleep 2m" }).action, "deny");
  assert.equal(evaluateBash({ command: "cat design/components.json" }).action, "deny");

  // Short waits and narrowed pipes remain allowed.
  assert.equal(
    evaluateBash({ command: "sleep 2 && curl -s http://localhost:5173" }).action,
    "allow",
  );
  assert.equal(
    evaluateBash({ command: "cat design/components.json | jq '.components | length'" }).action,
    "allow",
  );
  assert.equal(evaluateBash({ command: "mise run check:affected -- --quiet" }).action, "allow");
});

test("evaluatePrefixEdit advises without blocking when editing prompt-prefix files", () => {
  const agents = evaluatePrefixEdit({ file_path: join(root, "AGENTS.md") }, root);
  assert.equal(agents.action, "advise");
  if (agents.action === "advise") assert.match(agents.additionalContext, /AGENTS\.md/);

  const scoped = evaluatePrefixEdit({ file_path: join(root, ".claude/rules/web.md") }, root);
  assert.equal(scoped.action, "advise");

  const memory = evaluatePrefixEdit(
    { file_path: "/Users/example/.claude/projects/x/memory/MEMORY.md" },
    root,
  );
  assert.equal(memory.action, "advise");

  const code = evaluatePrefixEdit({ file_path: join(root, "packages/ui/src/Button.tsx") }, root);
  assert.equal(code.action, "allow");
});

test("evaluatePreToolUse respects XDS_DISABLE_HOOKS and formatHookOutput matches Claude protocol", () => {
  const bypassed = evaluatePreToolUse(
    { tool_name: "Read", tool_input: { file_path: join(root, "design/components.json") } },
    root,
    { XDS_DISABLE_HOOKS: "1" },
  );
  assert.equal(bypassed.action, "allow");
  assert.equal(formatHookOutput(bypassed), undefined);

  const denied = evaluatePreToolUse(
    { tool_name: "Read", tool_input: { file_path: join(root, "design/components.json") } },
    root,
    {},
  );
  const envelope = formatHookOutput(denied) as {
    hookSpecificOutput: {
      hookEventName: string;
      permissionDecision: string;
      permissionDecisionReason: string;
    };
  };
  assert.equal(envelope.hookSpecificOutput.hookEventName, "PreToolUse");
  assert.equal(envelope.hookSpecificOutput.permissionDecision, "deny");
  assert.ok(envelope.hookSpecificOutput.permissionDecisionReason.length > 0);
});
