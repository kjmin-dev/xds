import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type Job, plan } from "./affected.ts";
import { changedWorkflowJobs, contractOf, lockedFor, onlyReleaseVersion } from "./refine.ts";

const root = join(import.meta.dirname, "../../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const template = JSON.parse(read("template.json")) as Parameters<typeof plan>[1];

/** The jobs of a change to one file, from `before` to `after`. */
const jobsOf = (file: string, before: string, after: string) =>
  plan([file], template, { versions: () => ({ before, after }) }).jobs;
const macos = (jobs: Job[]) =>
  jobs.filter((job) => ["swift", "cli-macos", "desktop-macos", "library-swift"].includes(job));

function replaced(text: string, from: string | RegExp, to: string) {
  const next = text.replace(from, to);
  assert.notEqual(next, text, `${from} is not in the file any more: update this test`);
  return next;
}

test("a change inside one job of ci.yml runs that job", () => {
  const ci = read(".github/workflows/ci.yml");
  const file = ".github/workflows/ci.yml";
  const kotlin = replaced(ci, "    name: Kotlin\n", "    name: Compose\n");
  assert.deepEqual(changedWorkflowJobs(ci, kotlin), ["kotlin"]);
  assert.deepEqual(jobsOf(file, ci, kotlin), ["rust", "kotlin"]);

  const swift = replaced(ci, "    name: SwiftUI (macOS)\n", "    name: SwiftUI\n");
  assert.ok(macos(jobsOf(file, ci, swift)).includes("swift"));
});

test("a change to ci.yml outside its jobs, or to a job the planner does not know, runs every job", () => {
  const ci = read(".github/workflows/ci.yml");
  const file = ".github/workflows/ci.yml";
  const every = plan("all", template).jobs;
  const env = replaced(ci, '  MISE_AUTO_INSTALL: "false"\n', '  MISE_AUTO_INSTALL: "true"\n');
  assert.equal(changedWorkflowJobs(ci, env), undefined);
  assert.deepEqual(jobsOf(file, ci, env), every);
  assert.deepEqual(jobsOf(file, ci, `${ci}  another:\n    runs-on: ubuntu-latest\n`), every);
  assert.deepEqual(jobsOf(file, "", ci), every);
});

type Component = {
  name: string;
  clients: Record<string, object>;
  api: { props: object };
  options: object;
  differences?: object[];
};

const contract = (change: (component: Component) => void) => {
  const parsed = JSON.parse(read("design/components.json")) as { components: Component[] };
  const button = parsed.components.find((component) => component.name === "Button");
  assert.ok(button, "Button is in the contract");
  change(button);
  return JSON.stringify(parsed, null, 2);
};

test("components.json asks for the SwiftUI job only when what SwiftUI reads of it changes", () => {
  const file = "design/components.json";
  const before = contract(() => {});
  const other = contract((button) => {
    Object.assign(button.clients, { "ts-nsh": { source: "elsewhere.rs", symbol: "Other" } });
    Object.assign(button, {
      differences: [
        ...(button.differences ?? []),
        { kind: "only", option: "href", clients: ["ts-nsh"], note: "TSX alone" },
      ],
    });
  });
  assert.equal(contractOf("ios-swiftui", before), contractOf("ios-swiftui", other));
  assert.deepEqual(macos(jobsOf(file, before, other)), []);
  assert.ok(jobsOf(file, before, other).includes("nsh-ts"));

  const changes: ((button: Component) => void)[] = [
    (button) => Object.assign(button.clients["ios-swiftui"] ?? {}, { symbol: "Other" }),
    (button) => Object.assign(button.api.props, { another: { type: "string" } }),
    (button) => Object.assign(button.options, { variant: ["one"] }),
    // By input rather than by client, so it holds for SwiftUI as well.
    (button) =>
      Object.assign(button, { differences: [{ kind: "only", option: "href", input: "touch" }] }),
  ];
  for (const change of changes) {
    assert.deepEqual(macos(jobsOf(file, before, contract(change))), ["swift"]);
  }
  // A test of SwiftUI holds the labels to their order.
  const parsed = JSON.parse(before) as { labels: Record<string, unknown> };
  const reversed = Object.fromEntries(Object.entries(parsed.labels).toReversed());
  const labels = JSON.stringify({ ...parsed, labels: reversed }, null, 2);
  assert.deepEqual(macos(jobsOf(file, before, labels)), ["swift"]);
});

test("a release's version alone asks for no macOS runner, and still runs the checks on Linux", () => {
  const cargo = read("cli/Cargo.toml");
  const next = replaced(cargo, /^version = "[^"]+"/m, 'version = "99.0.0"');
  assert.ok(onlyReleaseVersion(cargo, next));
  const jobs = jobsOf("cli/Cargo.toml", cargo, next);
  assert.deepEqual(macos(jobs), []);
  assert.ok(jobs.includes("library-web") && jobs.includes("library-compose"));

  const more = replaced(next, /^description = .*/m, 'description = "Another"');
  assert.ok(!onlyReleaseVersion(cargo, more));
  assert.ok(!onlyReleaseVersion('serde = "1.0.0"', 'serde = "1.0.1"'));
  assert.deepEqual(macos(jobsOf("cli/Cargo.toml", cargo, more)), ["library-swift"]);
});

test("Cargo.lock asks for macOS when a crate that the desktop app or the CLI is built from changes", () => {
  const lock = read("Cargo.lock");
  const bump = (name: string) =>
    replaced(lock, new RegExp(`(name = "${name}"\\nversion = ")[^"]+`), "$1999.0.0");
  assert.deepEqual(macos(jobsOf("Cargo.lock", lock, bump("gpui-kit"))), ["desktop-macos"]);
  assert.deepEqual(macos(jobsOf("Cargo.lock", lock, bump("xds"))), []);
  assert.deepEqual(macos(jobsOf("Cargo.lock", lock, bump("nsh-base"))), []);
  assert.deepEqual(macos(jobsOf("Cargo.lock", lock, bump("crossterm"))), ["cli-macos"]);
  assert.ok(lockedFor("acme-desktop", lock).includes('name = "gpui-kit"'));
});

test("a file without two versions keeps what its path asks for", () => {
  const jobs = plan(["design/components.json"], template, { versions: () => undefined }).jobs;
  assert.deepEqual(jobs, plan(["design/components.json"], template).jobs);
  assert.ok(jobs.includes("swift"));
});
