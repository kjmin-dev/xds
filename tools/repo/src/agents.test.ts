// Holds root AGENTS.md and its scoped .claude/rules/*.md files to the contract shared across
// Claude Code, Codex, and Antigravity: root stays below every harness's truncation cap, CLAUDE.md
// delegates to it, and every scoped rule has valid path globs and an index entry in AGENTS.md.

import assert from "node:assert/strict";
import { access, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "../../..");

// Antigravity caps each rule file at 24,000 bytes and Codex caps combined project docs at 32 KiB.
// Holding root AGENTS.md below 22,000 bytes leaves headroom and prevents silent truncation.
const MAX_AGENTS_BYTES = 22_000;

/** Extracts the YAML `paths:` list from a rule file's leading frontmatter block. */
function parseFrontmatterPaths(source: string, file: string): string[] {
  const normalized = source.replaceAll("\r\n", "\n");
  assert.ok(normalized.startsWith("---\n"), `${file} must start with YAML frontmatter`);
  const end = normalized.indexOf("\n---\n", 4);
  assert.ok(end !== -1, `${file} must close its YAML frontmatter block`);
  const frontmatter = normalized.slice(4, end).split("\n");

  const pathsIndex = frontmatter.findIndex((line) => line.trim() === "paths:");
  assert.ok(pathsIndex !== -1, `${file} frontmatter must declare a paths: list`);

  const paths: string[] = [];
  for (const line of frontmatter.slice(pathsIndex + 1)) {
    if (!line.trim()) continue;
    if (!/^\s+/.test(line)) break;
    const match = /^\s*-\s+(.+?)\s*$/.exec(line);
    assert.ok(match?.[1], `${file} has an invalid paths entry: ${line}`);
    paths.push(match[1].replace(/^["']|["']$/g, ""));
  }
  return paths;
}

/** Returns the static directory or file prefix before any glob metacharacter. */
function staticPrefix(pattern: string): string {
  const globAt = pattern.search(/[*?[{]/);
  const raw = globAt === -1 ? pattern : pattern.slice(0, globAt);
  return raw.replace(/\/+$/, "");
}

test("root AGENTS.md stays within agent truncation caps", async () => {
  const agents = await readFile(join(root, "AGENTS.md"), "utf8");
  const bytes = Buffer.byteLength(agents, "utf8");
  assert.ok(
    bytes <= MAX_AGENTS_BYTES,
    `AGENTS.md is ${bytes} bytes (max ${MAX_AGENTS_BYTES}); move stack-specific rules into .claude/rules/`,
  );
});

test("CLAUDE.md delegates to root AGENTS.md", async () => {
  const claude = await readFile(join(root, "CLAUDE.md"), "utf8");
  assert.equal(claude.trim(), "@AGENTS.md");
});

test("every .claude/rules/*.md file has valid paths frontmatter and is indexed in AGENTS.md", async () => {
  const agents = await readFile(join(root, "AGENTS.md"), "utf8");
  const rulesDir = join(root, ".claude/rules");
  const files = (await readdir(rulesDir)).filter((name) => name.endsWith(".md")).toSorted();
  assert.ok(files.length > 0, "expected at least one scoped rule file under .claude/rules/");

  for (const file of files) {
    const rel = `.claude/rules/${file}`;
    const content = await readFile(join(rulesDir, file), "utf8");
    const paths = parseFrontmatterPaths(content, rel);
    assert.ok(paths.length > 0, `${rel} must list at least one path in paths:`);

    for (const pattern of paths) {
      const prefix = staticPrefix(pattern);
      assert.ok(prefix.length > 0, `${rel} path pattern "${pattern}" must have a static prefix`);
      await assert.doesNotReject(
        access(join(root, prefix)),
        `${rel} path prefix "${prefix}" (from "${pattern}") does not exist`,
      );
    }

    assert.ok(
      agents.includes(`(${rel})`),
      `${rel} must be linked from the Scoped rules table in AGENTS.md so non-Claude agents discover it`,
    );
  }
});

test("every .claude/rules/ reference in AGENTS.md resolves to an existing rule file", async () => {
  const agents = await readFile(join(root, "AGENTS.md"), "utf8");
  const matches = agents.matchAll(/\.claude\/rules\/([a-z0-9._-]+\.md)/g);
  const referenced = new Set(
    Array.from(matches, (match) => match[1]).filter((file): file is string => file !== undefined),
  );
  assert.ok(referenced.size > 0, "AGENTS.md should index .claude/rules/*.md files");

  for (const file of referenced) {
    await assert.doesNotReject(
      access(join(root, ".claude/rules", file)),
      `AGENTS.md references missing rule file .claude/rules/${file}`,
    );
  }
});

test(".claude/settings.json hooks point to existing repository scripts", async () => {
  const raw = await readFile(join(root, ".claude/settings.json"), "utf8");
  const settings = JSON.parse(raw) as {
    hooks?: Record<string, { hooks?: { type?: string; command?: string }[] }[]>;
  };
  const preToolUse = settings.hooks?.PreToolUse ?? [];
  assert.ok(preToolUse.length > 0, ".claude/settings.json should declare PreToolUse hooks");

  for (const group of preToolUse) {
    for (const hook of group.hooks ?? []) {
      assert.equal(hook.type, "command");
      const match = /tools\/repo\/src\/[a-z0-9._-]+\.ts/.exec(hook.command ?? "");
      assert.ok(match?.[0], `hook command must reference a tools/repo/src script: ${hook.command}`);
      await assert.doesNotReject(
        access(join(root, match[0])),
        `hook script does not exist: ${match[0]}`,
      );
    }
  }
});
