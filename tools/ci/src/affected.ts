// Which of CI's jobs a change needs (.github/workflows/ci.yml, the `plan` job).
//
//   node tools/ci/affected.ts --base <commit> [--head <commit>] [--quick]
//   node tools/ci/affected.ts --all
//
// A file belongs to the clients template.json gives it to: a target's own paths, a shared unit's
// (and so every target that requires the unit), or `common`, which every target takes. What
// template.json leaves out of a project (the CLI, the libraries' release tooling, the
// documentation site) is mapped here, in RULES, and a test fails while an entry of its `exclude`
// is not. A file that nothing maps runs every job, and so does a change to template.json itself
// or to this planner: a job left out by mistake would pass a change it never looked at.
//
// The `generated` and `rust` jobs run for every change: the first lints the workflows, and the
// second runs the CLI's tests, which read every file of the template.
//
// It prints `jobs` (a JSON array of job ids), `web` (the web frameworks whose library to check)
// and `quick` (`--quick`, or nothing) to $GITHUB_OUTPUT when it is set, and on standard output
// otherwise, and why each job runs to $GITHUB_STEP_SUMMARY. It needs nothing but Node and git.

import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

export const JOBS = [
  "js",
  "rust",
  "desktop",
  "desktop-electron",
  "desktop-tauri",
  "kotlin",
  "flutter",
  "swift",
  "docs",
  "cli",
  "build",
  "library-web",
  "a2ui-react",
  "library-react-native",
  "library-compose",
  "library-gpui",
  "library-flutter",
  "library-swift",
] as const;
export type Job = (typeof JOBS)[number];

export const FRAMEWORKS = ["react", "solid", "vue", "svelte"] as const;
export type Framework = (typeof FRAMEWORKS)[number];

/** What a change asks for: a job, or one framework's web library check. */
type Need = Job | `library-web:${Framework}`;

/** Every job, for what may touch anything. */
const ALL = "all";

/** The jobs that check each client of the template. */
const TARGETS: Record<string, Need[]> = {
  // The desktop shells run the React app, and the documentation site draws its components.
  "web-react": [
    "js",
    "library-web:react",
    "a2ui-react",
    "desktop-electron",
    "desktop-tauri",
    "docs",
  ],
  "web-solid": ["js", "library-web:solid"],
  "web-vue": ["js", "library-web:vue"],
  "web-svelte": ["js", "library-web:svelte"],
  "desktop-electron": ["js", "desktop-electron"],
  "desktop-tauri": ["js", "desktop-tauri"],
  "desktop-gpui": ["desktop", "library-gpui"],
  "mobile-react-native": ["js", "library-react-native", "docs"],
  "dart-flutter": ["flutter", "library-flutter"],
  "kotlin-compose": ["kotlin", "library-compose"],
  "ios-swiftui": ["swift", "library-swift"],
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

/**
 * What template.json leaves to this repository, and what it names but means more for CI than
 * its targets say. The longest path that a file is in decides.
 */
export const RULES: Record<string, Need[] | typeof ALL> = {
  "template.json": ALL,
  "mise.lock": ALL,
  "tools/ci": ALL,
  // The CLI's tests run in the rust job; its commands (create, eject, export-theme) make what the
  // libraries' checks compare, and it runs on macOS and Windows as well.
  cli: ["cli", ...LIBRARIES],
  "Cargo.lock": ["cli", "desktop", "desktop-tauri", ...LIBRARIES],
  // The CLI job installs the binary it built with each installer.
  "install.sh": ["cli"],
  "install.ps1": ["cli"],
  // The lockfile of every JavaScript package, the release tooling's included.
  "pnpm-lock.yaml": [
    "js",
    "docs",
    "desktop-electron",
    "desktop-tauri",
    ...LIBRARIES.filter((need) => need !== "library-gpui" && need !== "library-swift"),
  ],
  // The libraries' release tooling: workspace packages of their own, which the js job checks,
  // and the scripts of their consumer checks, which import each other.
  npm: ["js", ...LIBRARIES],
  "npm/cli": ["js", "cli"],
  "npm/web": [
    "js",
    ...FRAMEWORKS.map((framework) => `library-web:${framework}` as const),
    "a2ui-react",
  ],
  // The custom theme the consumer checks of every library apply.
  "npm/web/consumer/brand.json": ["js", ...LIBRARIES],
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
  a2ui: ["js", "a2ui-react", "docs"],
  "packages/a2ui-react": ["js", "a2ui-react", "docs"],
  "apps/docs": ["js", "docs"],
  // Every project has it, but it is a page to read: only the documentation site is built from it.
  "docs/design-system.md": ["docs"],
  // What the token compiler writes is committed beside the clients, and the generated job fails
  // while it is stale, so a change to what it writes changes their paths too. The libraries'
  // checks call it for the custom theme, and the CLI's tests compare `xds theme` with it.
  "tools/design-build": ["js", "cli", ...LIBRARIES],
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
  ".github/dependabot.yml": [],
};

type Template = {
  exclude: string[];
  common: string[];
  shared: Record<string, { paths: string[] }>;
  targets: { id: string; paths: string[]; requires?: string[] }[];
};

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

/** What one changed file asks for, as the longest rule or template.json path it is in decides. */
export function needsOf(file: string, template: Template): Need[] | typeof ALL {
  const candidates: [path: string, needs: Need[] | typeof ALL][] = Object.entries(RULES);
  for (const path of template.common) candidates.push([path, ALL]);
  for (const target of template.targets) {
    for (const path of target.paths) candidates.push([path, TARGETS[target.id] ?? ALL]);
  }
  for (const [unit, { paths }] of Object.entries(template.shared)) {
    const requiring = template.targets.filter((target) => target.requires?.includes(unit));
    const needs: Need[] = requiring.flatMap((target) => TARGETS[target.id] ?? []);
    // What a JavaScript or Rust package of this repository builds with, beyond the targets.
    if (unit === "js-workspace") needs.push("js", "docs", ...LIBRARIES);
    if (unit === "rust-workspace") needs.push("cli", ...LIBRARIES);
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

/** The jobs the changed files need. */
export function plan(files: string[] | typeof ALL, template: Template): Plan {
  const why = new Map<Job, string>();
  const web = new Set<Framework>();
  const add = (need: Need, file: string) => {
    const [job, framework] = need.split(":") as [Job, Framework | undefined];
    if (framework) web.add(framework);
    if (!why.has(job)) why.set(job, file);
  };
  why.set("rust", "every change: the CLI's tests read the whole template");
  for (const file of files === ALL ? [] : files) {
    const needs = needsOf(file, template);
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

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      base: { type: "string" },
      head: { type: "string", default: "HEAD" },
      all: { type: "boolean", default: false },
      quick: { type: "boolean", default: false },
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
  const result = plan(files, template);
  const outputs = [
    `jobs=${JSON.stringify(result.jobs)}`,
    `web=${JSON.stringify(result.web)}`,
    `quick=${values.quick ? "--quick" : ""}`,
  ].join("\n");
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
    values.quick
      ? "The libraries' consumer checks run with `--quick` (docs/library.md)."
      : "The libraries' consumer checks run whole.",
    "",
  ].join("\n");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${outputs}\n`);
  else console.log(outputs);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  else console.log(summary);
}
