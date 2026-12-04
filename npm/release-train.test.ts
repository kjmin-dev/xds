import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { CHANNELS, CLI_NPM, EXTENSIONS, npmDistTag } from "./channels.ts";
import { releaseVersion } from "./release-version.ts";

const root = resolve(import.meta.dirname, "..");

/** Extracts one job block from `.github/workflows/release.yml` by its two-space key. */
function workflowJob(yaml: string, name: string): string {
  const match = yaml.match(
    new RegExp(`^  ${name}:\\n([\\s\\S]*?)(?=^  [a-z0-9-]+:\\n|(?![\\s\\S]))`, "m"),
  );
  assert.ok(match, `.github/workflows/release.yml has no job "${name}"`);
  return match[1] ?? "";
}

/** Every channel and every extension: each is published from the same tag. */
const RELEASED = [...Object.values(CHANNELS), ...Object.values(EXTENSIONS)];

test("every channel declares an explicit stability level and a reason when preview", () => {
  for (const channel of RELEASED) {
    assert.ok(channel.stability === "stable" || channel.stability === "preview");
    assert.ok(channel.packages.length > 0, `${channel.id} must declare at least one package`);
    if (channel.stability === "preview") {
      assert.ok(
        channel.previewReason && channel.previewReason.trim().length > 0,
        `${channel.id} is preview and must declare previewReason`,
      );
    } else {
      assert.equal(channel.previewReason, undefined, `${channel.id} is stable; omit previewReason`);
    }
  }
});

test("npmDistTag maps prereleases to next and every release to latest", () => {
  assert.equal(npmDistTag("1.0.0"), "latest");
  assert.equal(npmDistTag("1.1.0"), "latest");
  assert.equal(npmDistTag("1.0.0-rc.1"), "next");
  assert.equal(npmDistTag("1.1.0-beta.1"), "next");
});

test("every channel's documentation names its packages and declared stability level", async () => {
  const overview = await readFile(join(root, "docs/library.md"), "utf8");
  for (const channel of RELEASED) {
    const doc = await readFile(join(root, channel.doc), "utf8");
    assert.ok(
      doc.includes(`\`${channel.stability}\``),
      `${channel.doc} must state its \`${channel.stability}\` stability level`,
    );
    for (const pkg of channel.packages) {
      assert.ok(doc.includes(`\`${pkg}\``), `${channel.doc} must name package \`${pkg}\``);
      assert.ok(
        overview.includes(`\`${pkg}\``) || overview.includes(pkg.split(":")[1] ?? pkg),
        `docs/library.md must name ${pkg}`,
      );
    }
  }
});

test("release.yml publishes and rehearses every channel from the same tag", async () => {
  const yaml = await readFile(join(root, ".github/workflows/release.yml"), "utf8");
  for (const channel of RELEASED) {
    const block = workflowJob(yaml, channel.releaseJob);
    assert.ok(
      block.includes("if: github.event_name == 'push'"),
      `${channel.releaseJob} must gate publishing on tag push`,
    );
    assert.ok(
      block.includes("if: github.event_name != 'push'") && block.includes("--dry-run"),
      `${channel.releaseJob} must rehearse publishing with --dry-run`,
    );
  }
});

test("an extension publishes only after the channel it is built on", async () => {
  const yaml = await readFile(join(root, ".github/workflows/release.yml"), "utf8");
  for (const extension of Object.values(EXTENSIONS)) {
    const block = workflowJob(yaml, extension.releaseJob);
    const needs = block.match(/^ {4}needs: (.+)$/m)?.[1] ?? "";
    const jobs = needs.replace(/[[\]\s]/g, "").split(",");
    assert.ok(
      jobs.includes(CHANNELS[extension.channel].releaseJob),
      `${extension.releaseJob} must need ${CHANNELS[extension.channel].releaseJob}`,
    );
  }
});

test("the CLI npm packages are documented and published with a rehearsal from the same tag", async () => {
  const cliDoc = await readFile(join(root, CLI_NPM.doc), "utf8");
  const overview = await readFile(join(root, "docs/library.md"), "utf8");
  for (const pkg of CLI_NPM.packages) {
    assert.ok(pkg.startsWith("@xds/"), `${pkg} must live under the @xds scope`);
    assert.ok(cliDoc.includes(`\`${pkg}\``), `${CLI_NPM.doc} must name package \`${pkg}\``);
  }
  assert.ok(
    overview.includes(`\`${CLI_NPM.package}\``),
    `docs/library.md must name ${CLI_NPM.package}`,
  );

  const yaml = await readFile(join(root, ".github/workflows/release.yml"), "utf8");
  const block = workflowJob(yaml, CLI_NPM.releaseJob);
  assert.ok(
    block.includes("if: github.event_name == 'push'"),
    `${CLI_NPM.releaseJob} must gate publishing on tag push`,
  );
  assert.ok(
    block.includes("if: github.event_name != 'push'") && block.includes("--dry-run"),
    `${CLI_NPM.releaseJob} must rehearse publishing with --dry-run`,
  );
});

test("the theme contract carries the same release version as cli/Cargo.toml", async () => {
  const version = await releaseVersion(root);
  const contract = JSON.parse(await readFile(join(root, "design/theme-contract.json"), "utf8")) as {
    version: string;
  };
  assert.equal(contract.version, version);
});
