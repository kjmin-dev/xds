// Which of CI's jobs a change needs (.github/workflows/ci.yml, the `plan` job).
//
//   node tools/ci/src/affected.ts --base <commit> [--head <commit>] [--quick] [--no-libraries]
//   node tools/ci/src/affected.ts --all
//
// A file belongs to the clients template.json gives it to: a target's own paths, a shared unit's
// (and so every target that requires the unit), or `common`, which every target takes. Client and
// common changes run the in-repo checks (`CORE_JOBS`) plus fast package builds inside those jobs,
// while external consumer E2E jobs (`library-*` and `a2ui-react`) run on pull requests only when
// packaging, CLI, token-builder, or manifest paths change (or with `--all`). `--no-libraries`
// omits external consumer jobs on `push: main` so cache-warming runs never starve runner slots.
//
// The `generated` and `rust` jobs run for every change: the first lints the workflows, and the
// second runs the CLI's tests, which read every file of the template.
//
// Four needs run on macOS: `swift` and `library-swift` in the workflow's `swift` job, `cli-macos`
// and `desktop-macos` in its `macos` job. `library-gpui` runs on Linux, in the `desktop` job. GitHub often hands out no macOS runner for minutes, or at
// all, so a change asks for one only when it can reach what the job checks: by its path here, and
// for the files that nearly every change touches by what changed in them (refine.ts).
//
// It prints `jobs` (a JSON array of job ids), `web` (the web frameworks whose library to check)
// and `quick` (`--quick`, or nothing) to $GITHUB_OUTPUT when it is set, and on standard output
// otherwise, and why each job runs to $GITHUB_STEP_SUMMARY. It needs nothing but Node and git.

import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { changedWorkflowJobs, contractOf, lockedFor, onlyReleaseVersion } from "./refine.ts";

export const CORE_JOBS = [
  "js",
  "web-previews",
  "rust",
  "desktop",
  "nsh",
  "nsh-ts",
  "desktop-electron",
  "desktop-tauri",
  "kotlin",
  "flutter",
  "swift",
  "docs",
  "cli",
  "cli-macos",
  "desktop-macos",
] as const;

export const LIBRARY_JOBS = [
  "library-web",
  "a2ui-react",
  "library-react-native",
  "library-compose",
  "library-gpui",
  "library-flutter",
  "library-swift",
] as const;

export const JOBS = [...CORE_JOBS, "build", ...LIBRARY_JOBS] as const;
export type Job = (typeof JOBS)[number];

export const FRAMEWORKS = ["react", "solid", "vue", "svelte"] as const;
export type Framework = (typeof FRAMEWORKS)[number];

/** What a change asks for: a job, or one framework's web library check. */
type Need = Job | `library-web:${Framework}`;

/** Every job, including external library consumer checks, for what may touch anything. */
const ALL = "all";

/** In-repo jobs that check each client of the template. */
const TARGETS: Record<string, Need[]> = {
  // The desktop shells run the React app, and the documentation site draws its components.
  "web-react": ["js", "web-previews", "desktop-electron", "desktop-tauri", "docs"],
  "web-solid": ["js", "web-previews"],
  "web-vue": ["js", "web-previews"],
  "web-svelte": ["js", "web-previews"],
  "desktop-electron": ["js", "desktop-electron"],
  "desktop-tauri": ["js", "desktop-tauri"],
  "desktop-gpui": ["desktop"],
  "rust-nsh": ["nsh"],
  "ts-nsh": ["nsh-ts"],
  "mobile-react-native": ["js", "docs"],
  "dart-flutter": ["flutter"],
  "kotlin-compose": ["kotlin"],
  "ios-swiftui": ["swift"],
};

/** External consumer checks per target, included locally when `check:affected --libraries` runs. */
const TARGET_LIBRARIES: Record<string, Need[]> = {
  "web-react": ["library-web:react", "a2ui-react"],
  "web-solid": ["library-web:solid"],
  "web-vue": ["library-web:vue"],
  "web-svelte": ["library-web:svelte"],
  "desktop-gpui": ["library-gpui"],
  "mobile-react-native": ["library-react-native"],
  "dart-flutter": ["library-flutter"],
  "kotlin-compose": ["library-compose"],
  "ios-swiftui": ["library-swift"],
};

/** Every library's consumer check, each of which scaffolds with the CLI and its embedded template. */
const LIBRARIES: Need[] = [
  ...FRAMEWORKS.map((framework) => `library-web:${framework}` as const),
  "a2ui-react",
  "library-react-native",
  "library-compose",
  "library-gpui",
  "library-flutter",
  "library-swift",
];

const LIBRARY_JOB_SET = new Set<Job>(["build", ...LIBRARY_JOBS]);

/** What runs on a macOS runner. */
const MACOS: ReadonlySet<Need> = new Set(["swift", "cli-macos", "desktop-macos", "library-swift"]);

const withoutMacos = (needs: Need[]) => needs.filter((need) => !MACOS.has(need));

/** The CLI's own commands, which nothing that makes, copies or exports a project's files uses. */
const CLI_ONLY = [
  // Pages to read, laid over the root of a new project.
  "cli/overlay",
  "cli/src/mcp.rs",
  "cli/src/tests.rs",
  "cli/tests",
];

/** What installs or replaces the binary, which each system does in its own way. */
const CLI_INSTALL = [
  "cli/check-install.sh",
  "cli/src/self_update.rs",
  "cli/src/upgrade.rs",
  "cli/tests/cli/self_update.rs",
];

/** What the exports import, for a name or a preview: the checks on Linux run the same exports. */
const CLI_SHARED = [
  "cli/src/a2ui.rs",
  "cli/src/a2ui_validate.rs",
  "cli/src/preview.rs",
  "cli/src/prompt.rs",
];

/**
 * What template.json leaves to this repository, and what it names but means more for CI than
 * its targets say. The longest path that a file is in decides.
 */
export const RULES: Record<string, Need[] | typeof ALL> = {
  "template.json": ALL,
  "tools/ci": ALL,
  // The local runner of checks and the report at the end of a run: no other job uses them.
  "tools/ci/src/check-affected.ts": ["js"],
  "tools/ci/src/report-timings.ts": ["js"],
  "tools/ci/src/rerun-lost.ts": ["js"],
  ".github/workflows/ci.yml": ALL,
  "mise.lock": [...CORE_JOBS].filter((job) => !job.endsWith("-macos")),
  // The CLI's tests run in the rust job; its commands (create, eject, export-theme) make what the
  // libraries' checks compare, and it runs on macOS and Windows as well.
  cli: ["cli", ...LIBRARIES],
  ...Object.fromEntries(CLI_ONLY.map((path): [string, Need[]] => [path, ["cli"]])),
  ...Object.fromEntries(
    CLI_INSTALL.map((path): [string, Need[]] => [path, ["cli", "cli-macos"]]),
  ),
  ...Object.fromEntries(
    CLI_SHARED.map((path): [string, Need[]] => [path, withoutMacos(["cli", ...LIBRARIES])]),
  ),
  // On macOS when the crates that the CLI, or the desktop app, is built from change (`refined`).
  "Cargo.lock": ["cli", "desktop", "nsh", "nsh-ts", "desktop-tauri", "cli-macos", "desktop-macos"],
  // The macOS-only code of the GPUI library (`cfg(target_os = "macos")`), and its dependency.
  "crates/acme-ui/Cargo.toml": ["desktop", "desktop-macos"],
  "crates/acme-ui/src/theme.rs": ["desktop", "desktop-macos"],
  // The CLI job installs the binary it built with each installer.
  "install.sh": ["cli-macos"],
  "install.ps1": ["cli"],
  // The lockfile of every JavaScript package: verified across JS, web previews, docs, and web desktop shells.
  "pnpm-lock.yaml": ["js", "web-previews", "docs", "desktop-electron", "desktop-tauri"],
  // The libraries' release tooling: workspace packages of their own, which the js job checks,
  // and the scripts of their consumer checks, which import each other.
  npm: ["js", ...LIBRARIES],
  "npm/cli": ["js", "cli", "cli-macos"],
  "npm/web": [
    "js",
    ...FRAMEWORKS.map((framework) => `library-web:${framework}` as const),
    "a2ui-react",
  ],
  // The custom theme and visual variants the consumer checks of every library apply.
  "npm/web/consumer/brand.json": ["js", ...LIBRARIES],
  "npm/web/consumer/variants.json": ["js", ...LIBRARIES],
  "npm/react-native": ["js", "library-react-native"],
  // Read only by the token build, to write the release's version into the guides and the theme
  // file above: those paths run their own jobs when it changes them.
  "npm/release-docs.ts": ["js"],
  maven: [
    "js",
    "library-compose",
    "library-gpui",
    "library-flutter",
    "library-react-native",
    "library-swift",
  ],
  "maven/consumer.ts": ["js", "library-compose"],
  "maven/emulator.ts": ["js", "library-compose", "library-react-native"],
  "maven/publish.gradle.kts": ["js", "library-compose"],
  "maven/upload.ts": ["js"],
  "maven/mirror.init.gradle": [
    "js",
    "kotlin",
    "flutter",
    "library-compose",
    "library-flutter",
    "library-react-native",
  ],
  "crates-io": ["js", "library-gpui"],
  "pub-dev": ["js", "library-flutter"],
  "swift-pm": ["js", "library-swift"],
  // The CLI compiles in the catalogs, the rules and the examples written here, and its tests
  // hold `xds a2ui validate` to the recorded cases.
  a2ui: ["js", "cli", "a2ui-react", "docs"],
  "packages/a2ui-react": ["js", "a2ui-react", "docs"],
  "apps/docs": ["js", "docs"],
  // Every project has it, but it is a page to read: only the documentation site is built from it.
  "docs/design-system.md": ["docs"],
  // What the token compiler writes is committed beside the clients, and the generated job fails
  // while it is stale, so a change to what it writes changes their paths too. The libraries'
  // checks call it for the custom theme, and the CLI's tests compare `xds theme` with it.
  "tools/design-build": ["js", "cli", ...LIBRARIES],
  // These judge colors and write nothing. The checks on Linux hold the custom theme to them.
  "tools/design-build/src/color-vision.ts": withoutMacos(["js", "cli", ...LIBRARIES]),
  "tools/design-build/src/contrast.ts": withoutMacos(["js", "cli", ...LIBRARIES]),
  // The SwiftUI client reads nothing else of design/: what the token compiler writes for it is
  // under swift/, and the generated job fails while that is stale.
  design: [...CORE_JOBS].filter((job) => !MACOS.has(job)),
  "design/components.json": [...CORE_JOBS].filter((job) => !job.endsWith("-macos")),
  "mise.toml": [...CORE_JOBS].filter((job) => !job.endsWith("-macos")),
  ".gitignore": ["js", "cli"],
  ".editorconfig": [],
  ".gitattributes": [],
  // The documentation site's pages are written from these.
  docs: ["docs"],
  "README.md": ["docs"],
  "README.ko.md": ["docs"],
  "CHANGELOG.md": ["docs"],
  // The generated job checks the changelog's waiting entries, and the lists' order, on every
  // change; the js job runs the tests of the tools that do it.
  changes: [],
  "tools/keep-sorted.ts": [],
  "tools/repo": ["js"],
  "CONTRIBUTING.md": ["docs"],
  "tools/deploy": ["js"],
  // npm/release-train.test.ts holds its jobs to the channels of npm/channels.ts.
  ".github/workflows/release.yml": ["js"],
  "tools/lint": ["js"],
  // Read by the CLI's tests, or by no check at all; the generated job lints the workflows.
  "AGENTS.md": [],
  "CLAUDE.md": [],
  LICENSE: [],
  skills: [],
  ".claude": [],
  ".claude-plugin": [],
  ".github/workflows/docs.yml": [],
  ".github/workflows/preview.yml": [],
  ".github/workflows/a2ui.yml": [],
  ".github/workflows/rerun-lost-runners.yml": ["js"],
  ".github/dependabot.yml": [],
};

type Template = {
  exclude: string[];
  common: string[];
  shared: Record<string, { paths: string[] }>;
  targets: { id: string; paths: string[]; requires?: string[] }[];
};

export type PlanOptions = {
  /** Also map client, shared, common, and lockfile changes to their library consumer checks. */
  clientLibraries?: boolean;
  /** Strip external library consumer jobs (used by `push: main` cache-warming runs). */
  noLibraries?: boolean;
  /** The text of a changed file before and after, where git has both. */
  versions?: (file: string) => Versions | undefined;
};

export type Versions = { before: string; after: string };

export type Plan = {
  jobs: Job[];
  web: Framework[];
  /** For each job, the first file that asks for it. */
  why: Map<Job, string>;
};

/** Whether `file` is `path` or lies under it. */
function within(file: string, path: string) {
  return file === path || file.startsWith(`${path}/`);
}

function targetNeeds(id: string, clientLibraries: boolean): Need[] | undefined {
  const core = TARGETS[id];
  if (!core) return undefined;
  return clientLibraries ? [...core, ...(TARGET_LIBRARIES[id] ?? [])] : core;
}

/** What one changed file asks for, as the longest rule or template.json path it is in decides. */
export function needsOf(
  file: string,
  template: Template,
  options: PlanOptions = {},
): Need[] | typeof ALL {
  // The tests of the tools and the release scripts run in the js job, and nothing else reads them.
  if (/^(tools|npm|maven)\/.*\.test\.ts$/.test(file)) return ["js"];
  const clientLibraries = options.clientLibraries ?? false;
  const candidates: [path: string, needs: Need[] | typeof ALL][] = Object.entries(RULES).map(
    ([path, needs]) => {
      if (!clientLibraries || needs === ALL) return [path, needs];
      if (path === "mise.lock") return [path, ALL];
      if (path === "Cargo.lock") return [path, [...needs, ...LIBRARIES]];
      if (path === "pnpm-lock.yaml") {
        return [
          path,
          [
            ...needs,
            ...LIBRARIES.filter((need) => need !== "library-gpui" && need !== "library-swift"),
          ],
        ];
      }
      return [path, needs];
    },
  );
  for (const path of template.common) {
    candidates.push([path, clientLibraries ? ALL : [...CORE_JOBS]]);
  }
  for (const target of template.targets) {
    const resolved = targetNeeds(target.id, clientLibraries) ?? ALL;
    for (const path of target.paths) candidates.push([path, resolved]);
  }
  for (const [unit, { paths }] of Object.entries(template.shared)) {
    const requiring = template.targets.filter((target) => target.requires?.includes(unit));
    const needs: Need[] = requiring.flatMap(
      (target) => targetNeeds(target.id, clientLibraries) ?? [],
    );
    // What a JavaScript or Rust package of this repository builds with, beyond the targets.
    if (unit === "js-workspace") {
      needs.push("js", "docs", ...(clientLibraries ? LIBRARIES : []));
    }
    if (unit === "rust-workspace") {
      needs.push("cli", ...(clientLibraries ? LIBRARIES : []));
    }
    for (const path of paths) {
      candidates.push([path, requiring.some((target) => !TARGETS[target.id]) ? ALL : needs]);
    }
  }
  let best: [string, Need[] | typeof ALL] | undefined;
  for (const candidate of candidates) {
    if (within(file, candidate[0]) && (!best || candidate[0].length > best[0].length)) {
      best = candidate;
    }
  }
  return best ? best[1] : ALL;
}

/** The needs behind each job of ci.yml that is not a need itself, or runs whatever changes. */
const WORKFLOW_JOBS: Record<string, Need[]> = {
  plan: [],
  generated: [],
  rust: [],
  ci: [],
  desktop: ["desktop", "library-gpui"],
  macos: ["cli-macos", "desktop-macos"],
  swift: ["swift", "library-swift"],
  "library-web": LIBRARIES.filter((need) => need.startsWith("library-web:")),
};

/** The files that name the release's version, which every release changes. */
const VERSIONED = new Set([
  "cli/Cargo.toml",
  "design/theme-contract.json",
  "npm/web/consumer/brand.json",
  "npm/web/consumer/variants.json",
]);

/** The files whose content decides (`refined`): only these are read, at both commits. */
const REFINED = new Set([
  ".github/workflows/ci.yml",
  "design/components.json",
  "Cargo.lock",
  ...VERSIONED,
]);

/** `needs` without what the change inside the file cannot reach. */
function refined(
  file: string,
  needs: Need[] | typeof ALL,
  { before, after }: Versions,
): Need[] | typeof ALL {
  if (file === ".github/workflows/ci.yml") {
    const jobs = changedWorkflowJobs(before, after);
    const known = (id: string) => id in WORKFLOW_JOBS || (JOBS as readonly string[]).includes(id);
    if (!jobs?.every(known)) return ALL;
    return jobs.flatMap((id) => WORKFLOW_JOBS[id] ?? [id as Job]);
  }
  if (needs === ALL) return needs;
  if (file === "design/components.json") {
    const same = contractOf("ios-swiftui", before) === contractOf("ios-swiftui", after);
    return same ? needs.filter((need) => need !== "swift") : needs;
  }
  if (file === "Cargo.lock") {
    const same = (name: string) => lockedFor(name, before) === lockedFor(name, after);
    return needs.filter(
      (need) =>
        !(need === "desktop-macos" && same("acme-desktop")) &&
        !(need === "cli-macos" && same("xds")),
    );
  }
  // The release checks every library whole, on macOS too, before it publishes.
  if (VERSIONED.has(file) && onlyReleaseVersion(before, after)) return withoutMacos(needs);
  return needs;
}

/** The jobs the changed files need. */
export function plan(
  files: string[] | typeof ALL,
  template: Template,
  options: PlanOptions = {},
): Plan {
  const why = new Map<Job, string>();
  const web = new Set<Framework>();
  const add = (need: Need, file: string) => {
    const [job, framework] = need.split(":") as [Job, Framework | undefined];
    if (options.noLibraries && LIBRARY_JOB_SET.has(job)) return;
    if (framework) web.add(framework);
    if (!why.has(job)) why.set(job, file);
  };
  why.set("rust", "every change: the CLI's tests read the whole template");
  for (const file of files === ALL ? [] : files) {
    const versions = REFINED.has(file) ? options.versions?.(file) : undefined;
    const byPath = needsOf(file, template, options);
    const needs = versions ? refined(file, byPath, versions) : byPath;
    const all = needs === ALL;
    for (const need of all
      ? [...JOBS.filter((job) => job !== "library-web"), ...LIBRARIES]
      : needs) {
      add(need, all ? `${file} (every job)` : file);
    }
  }
  if (files === ALL) {
    for (const need of [...JOBS.filter((job) => job !== "library-web"), ...LIBRARIES]) {
      add(need, "every job was asked for");
    }
  }
  // The consumer checks take the CLI and the npm packages from the build job.
  const built = [
    "library-web",
    "a2ui-react",
    "library-react-native",
    "library-compose",
    "library-flutter",
  ];
  const user = built.find((job) => why.has(job as Job));
  if (user && !why.has("build")) why.set("build", `the ${user} job`);
  return {
    jobs: JOBS.filter((job) => why.has(job)),
    web: FRAMEWORKS.filter((framework) => web.has(framework)),
    why,
  };
}

/** The files that differ between `base` and `head`, or undefined when git cannot tell. */
function changedFiles(base: string, head: string): string[] | undefined {
  if (/^0+$/.test(base)) return undefined;
  try {
    const output = execFileSync("git", ["diff", "--name-only", `${base}...${head}`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });
    return output.split("\n").filter(Boolean);
  } catch {
    return undefined;
  }
}

/** Reads a file at two commits. A file that one of them lacks, or a commit git lacks, has no versions. */
export function versionsBetween(base: string, head: string) {
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  let from: string | undefined;
  return (file: string): Versions | undefined => {
    try {
      from ??= git("merge-base", base, head).trim();
      return { before: git("show", `${from}:${file}`), after: git("show", `${head}:${file}`) };
    } catch {
      return undefined;
    }
  };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      base: { type: "string" },
      head: { type: "string", default: "HEAD" },
      all: { type: "boolean", default: false },
      quick: { type: "boolean", default: false },
      "no-libraries": { type: "boolean", default: false },
    },
  });
  const root = join(import.meta.dirname, "../../..");
  const template = JSON.parse(readFileSync(join(root, "template.json"), "utf8")) as Template;
  let files: string[] | typeof ALL = ALL;
  if (!values.all) {
    if (!values.base) throw new Error("Pass --base <commit>, or --all.");
    const changed = changedFiles(values.base, values.head);
    if (changed) files = changed;
    else console.log(`git cannot compare ${values.base} with ${values.head}: every job runs.`);
  }
  const result = plan(files, template, {
    noLibraries: values["no-libraries"],
    ...(values.base ? { versions: versionsBetween(values.base, values.head) } : {}),
  });
  const outputs = [
    `jobs=${JSON.stringify(result.jobs)}`,
    `web=${JSON.stringify(result.web)}`,
    `quick=${values.quick ? "--quick" : ""}`,
  ].join("\n");
  const modeNote = values["no-libraries"]
    ? "External library consumer checks are skipped on main (`--no-libraries`)."
    : values.quick
      ? "Packaging library consumer checks run with `--quick` (docs/library.md)."
      : "Packaging library consumer checks run in smoke mode.";
  const summary = [
    `### Jobs for ${files === ALL ? "every file" : `${files.length} changed files`}`,
    "",
    "| Job | Because of |",
    "| --- | --- |",
    ...result.jobs.map(
      (job) =>
        `| ${job === "library-web" ? `library-web (${result.web.join(", ")})` : job} | ${result.why.get(job)} |`,
    ),
    "",
    modeNote,
    "",
  ].join("\n");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${outputs}\n`);
  else console.log(outputs);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  else console.log(summary);
}
