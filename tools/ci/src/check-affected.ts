// Runs only the local mise checks that the current branch and working tree can reach, reusing
// CI's planner (affected.ts).
//
//   node tools/ci/src/check-affected.ts [--base <ref>] [--fast-js] [--libraries] [--full] [--dry-run]
//   node tools/ci/src/check-affected.ts --js-changed [--base <ref>] [--dry-run]
//
// Keeping inner-loop verification scoped to changed stacks avoids unnecessary multi-minute runs
// across untouched clients and keeps agent turns well within prompt-cache TTL windows.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import { type Plan, plan } from "./affected.ts";

export type TaskInvocation = {
  task: string;
  args?: string[];
  label: string;
};

export type LocalTaskOptions = {
  libraries?: boolean;
  fastJs?: boolean;
  quick?: boolean;
  platform?: NodeJS.Platform;
};

const JS_ROOT_FILES = new Set([
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  ".oxfmtrc.jsonc",
  ".oxlintrc.jsonc",
  ".pnpmfile.cjs",
  "tools/check-tsrs.ts",
]);

/** Maps a CI job plan and changed file list to the ordered local mise tasks to execute. */
export function localTasks(
  planned: Plan,
  files: readonly string[],
  options: LocalTaskOptions = {},
): TaskInvocation[] {
  const platform = options.platform ?? process.platform;
  const quick = options.quick ?? true;
  const tasks: TaskInvocation[] = [
    { task: "check:generated", label: "check:generated" },
    { task: "check:sorted", label: "check:sorted" },
    { task: "check:changelog", label: "check:changelog" },
    { task: "check:agents", label: "check:agents" },
  ];
  if (files.some((file) => file.startsWith(".github/workflows/"))) {
    tasks.push({ task: "check:workflows", label: "check:workflows" });
  }

  const jobs = new Set(planned.jobs);
  if (jobs.has("js")) {
    const task = options.fastJs ? "check:js:changed" : "check:js";
    tasks.push({ task, label: task });
  }
  if (jobs.has("rust")) {
    tasks.push({ task: "check:rust", label: "check:rust" });
  } else if (jobs.has("cli")) {
    // check:rust already lints and tests xds, so check:cli is only needed when rust is absent.
    tasks.push({ task: "check:cli", label: "check:cli" });
  }
  if (jobs.has("desktop") && platform === "darwin") {
    tasks.push({ task: "check:desktop", label: "check:desktop" });
  }
  if (jobs.has("desktop-electron")) {
    tasks.push({ task: "//desktop-electron:check", label: "//desktop-electron:check" });
  }
  if (jobs.has("desktop-tauri")) {
    tasks.push({ task: "//desktop-tauri:check", label: "//desktop-tauri:check" });
  }
  if (jobs.has("kotlin")) {
    tasks.push({ task: "//kotlin:check", label: "//kotlin:check" });
  }
  if (jobs.has("flutter")) {
    tasks.push({ task: "//flutter:check", label: "//flutter:check" });
  }
  if (jobs.has("swift") && platform === "darwin") {
    tasks.push({ task: "check:swift", label: "check:swift" });
  }
  if (jobs.has("docs")) {
    tasks.push({ task: "check:docs", label: "check:docs" });
  }

  if (options.libraries) {
    if (planned.web.length > 0) {
      const args = ["--frameworks", planned.web.join(","), ...(quick ? ["--quick"] : [])];
      tasks.push({
        task: "check:library-web",
        args,
        label: `check:library-web (${planned.web.join(",")})`,
      });
    }
    if (jobs.has("a2ui-react")) {
      tasks.push({ task: "check:a2ui-react", label: "check:a2ui-react" });
    }
    if (jobs.has("library-react-native")) {
      tasks.push({
        task: "check:library-react-native",
        args: ["--skip-android"],
        label: "check:library-react-native (--skip-android)",
      });
    }
    if (jobs.has("library-compose")) {
      tasks.push({
        task: "check:library-compose",
        args: ["--platforms", "desktop"],
        label: "check:library-compose (--platforms desktop)",
      });
    }
    if (jobs.has("library-gpui") && platform === "darwin") {
      const args = quick ? ["--quick"] : [];
      tasks.push({
        task: "check:library-gpui",
        ...(args.length > 0 ? { args } : {}),
        label: quick ? "check:library-gpui (--quick)" : "check:library-gpui",
      });
    }
    if (jobs.has("library-flutter")) {
      tasks.push({
        task: "check:library-flutter",
        args: ["--platforms", "render,android"],
        label: "check:library-flutter (--platforms render,android)",
      });
    }
    if (jobs.has("library-swift") && platform === "darwin") {
      const args = quick ? ["--quick"] : [];
      tasks.push({
        task: "check:library-swift",
        ...(args.length > 0 ? { args } : {}),
        label: quick ? "check:library-swift (--quick)" : "check:library-swift",
      });
    }
  }

  return tasks;
}

export type WorkspacePackage = {
  name: string;
  path: string;
};

/**
 * Resolves the pnpm package filters for a set of repo-relative changed files.
 * Returns `"all"` when a workspace-wide config changed, or the owning package names (longest path
 * wins) so `--filter "...<pkg>"` checks those packages and every workspace package depending on
 * them.
 */
export function affectedJsPackages(
  files: readonly string[],
  packages: readonly WorkspacePackage[],
): "all" | string[] {
  if (files.some((file) => JS_ROOT_FILES.has(file))) return "all";
  const found = new Set<string>();
  for (const file of files) {
    let best: WorkspacePackage | undefined;
    for (const pkg of packages) {
      if (
        (file === pkg.path || file.startsWith(`${pkg.path}/`)) &&
        (!best || pkg.path.length > best.path.length)
      ) {
        best = pkg;
      }
    }
    if (best) found.add(best.name);
  }
  return [...found].toSorted((a, b) => a.localeCompare(b, "en"));
}

function git(root: string, args: string[]): string | undefined {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

function resolveBase(root: string, explicit?: string): string | undefined {
  if (explicit) return explicit;
  for (const candidate of ["origin/main", "main"]) {
    if (git(root, ["rev-parse", "--verify", "--quiet", candidate])) return candidate;
  }
  return undefined;
}

/** Collects branch commits since `base`, staged, unstaged, and untracked files. */
function localChangedFiles(root: string, base: string | undefined): string[] | undefined {
  const files = new Set<string>();
  const addLines = (output: string | undefined) => {
    if (!output) return;
    for (const line of output.split("\n")) {
      if (line) files.add(line);
    }
  };
  if (base) {
    const committed = git(root, ["diff", "--name-only", `${base}...HEAD`]);
    if (committed === undefined) return undefined;
    addLines(committed);
  }
  addLines(git(root, ["diff", "--name-only", "--cached"]));
  addLines(git(root, ["diff", "--name-only"]));
  addLines(git(root, ["ls-files", "--others", "--exclude-standard"]));
  return [...files].toSorted((a, b) => a.localeCompare(b, "en"));
}

function runCommand(
  command: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  console.log(`$ ${command} ${args.join(" ")}`);
  execFileSync(command, args, { cwd, stdio: "inherit", env });
}

function workspacePackages(root: string): WorkspacePackage[] {
  const raw = execFileSync("pnpm", ["--recursive", "ls", "--depth", "-1", "--json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  const parsed = JSON.parse(raw) as { name?: string; path: string }[];
  return parsed
    .filter((entry): entry is { name: string; path: string } => Boolean(entry.name))
    .map((entry) => ({
      name: entry.name,
      path: relative(root, entry.path).split(sep).join("/"),
    }))
    .filter((entry) => entry.path !== "" && !entry.path.startsWith(".."));
}

function runJsChanged(root: string, files: readonly string[], dryRun: boolean) {
  const affected = affectedJsPackages(files, workspacePackages(root));
  const filterArgs =
    affected === "all" ? ["--recursive"] : affected.flatMap((name) => ["--filter", `...${name}`]);
  const lintEnv: NodeJS.ProcessEnv = {
    ...process.env,
    OXLINT_TSGOLINT_PATH: `node_modules/.bin/tsrs-lint${process.platform === "win32" ? ".CMD" : ""}`,
    TSRS_FAST: "0",
  };
  const compilerDirs: string[] = [];
  const compilerChanged = files.some((file) => file.startsWith("tools/react-compiler/"));
  if (compilerChanged || files.some((file) => file.startsWith("packages/ui/"))) {
    compilerDirs.push("packages/ui/src");
  }
  if (compilerChanged || files.some((file) => file.startsWith("packages/ui-native/"))) {
    compilerDirs.push("packages/ui-native/src");
  }

  const steps: { command: string; args: string[]; env?: NodeJS.ProcessEnv }[] = [
    { command: "pnpm", args: ["exec", "oxfmt", "--check"] },
    { command: "node", args: ["tools/check-tsrs.ts"] },
    {
      command: "pnpm",
      args: ["exec", "oxlint", "--type-aware", "--report-unused-disable-directives-severity=error"],
      env: lintEnv,
    },
  ];
  if (affected === "all" || affected.length > 0) {
    steps.push({ command: "pnpm", args: [...filterArgs, "--if-present", "run", "typecheck"] });
    if (compilerDirs.length > 0) {
      steps.push({
        command: "node",
        args: ["tools/react-compiler/src/check.ts", ...compilerDirs],
      });
    }
    steps.push({ command: "pnpm", args: [...filterArgs, "--if-present", "run", "test"] });
  } else {
    console.log("No JavaScript workspace packages changed; running format and lint only.");
  }

  if (dryRun) {
    console.log(
      `JS packages (${affected === "all" ? "all" : affected.join(", ") || "none"}): ${steps.length} steps`,
    );
    for (const step of steps) console.log(`  ${step.command} ${step.args.join(" ")}`);
    return;
  }

  for (const step of steps) {
    runCommand(step.command, step.args, root, step.env);
  }
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      base: { type: "string" },
      libraries: { type: "boolean", default: false },
      "fast-js": { type: "boolean", default: false },
      "js-changed": { type: "boolean", default: false },
      full: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const root = join(import.meta.dirname, "../../..");
  const base = resolveBase(root, values.base);
  const changed = localChangedFiles(root, base);

  if (values["js-changed"]) {
    runJsChanged(root, changed ?? [...JS_ROOT_FILES], values["dry-run"]);
  } else {
    const template = JSON.parse(readFileSync(join(root, "template.json"), "utf8")) as Parameters<
      typeof plan
    >[1];
    const files = changed ?? [];
    const planned = plan(changed ?? "all", template);
    const tasks = localTasks(planned, files, {
      libraries: values.libraries,
      fastJs: values["fast-js"],
      quick: !values.full,
    });
    console.log(
      `Affected checks for ${changed ? `${changed.length} changed files` : "all files"} (base: ${base ?? "none"}):`,
    );
    for (const item of tasks) console.log(`  - ${item.label}`);
    if (!values["dry-run"]) {
      for (const item of tasks) {
        const args = item.args?.length
          ? ["run", item.task, "--", ...item.args]
          : ["run", item.task];
        runCommand("mise", args, root);
      }
    }
  }
}
