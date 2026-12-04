// Publishes the SwiftUI/UIKit library to the `xds-swift` Swift Package Manager repository for a
// release, or rehearses it:
//
//   node swift-pm/publish.ts [--dry-run]
//
// It pushes `swift-pm/dist/xds-swift`, the directory build.ts built and consumer.ts verified, as a
// release commit and SemVer tag `<version>` on `github.com/kjmin-dev/xds-swift`. If `<version>` is
// already tagged there, publishing is skipped so reruns are idempotent.
//
// Publishing requires the `SWIFT_PACKAGE_TOKEN` secret (a fine-grained PAT or GitHub App token
// with Contents: Read and write on `kjmin-dev/xds-swift`).
//
// With --dry-run (a release rehearsal), nothing is pushed: it validates `Package.swift`, verifies
// `SWIFT_PACKAGE_TOKEN` is present and accepted with push permissions on `kjmin-dev/xds-swift`,
// and fails if the secret is missing or refused.

import { execFileSync } from "node:child_process";
import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { root, run } from "../maven/build.ts";
import { releaseVersion } from "../npm/release-version.ts";
import { PACKAGE_DIR } from "./build.ts";

const OWNER = "kjmin-dev";
const REPO = "xds-swift";
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

const { values } = parseArgs({ options: { "dry-run": { type: "boolean", default: false } } });
const dryRun = values["dry-run"];
const version = await releaseVersion(root);
const directory = join(root, "swift-pm/dist", PACKAGE_DIR);
const token = process.env.SWIFT_PACKAGE_TOKEN;

if (process.platform === "darwin") {
  run("swift", ["package", "dump-package"], directory);
}

const problems: string[] = [];
if (!token) {
  problems.push(
    `SWIFT_PACKAGE_TOKEN is not set: add a token with Contents write access to ${OWNER}/${REPO} (docs/swift-library.md).`,
  );
} else {
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "xds-release",
  };
  const response = await fetch(API, { headers });
  if (response.status === 404) {
    problems.push(
      `GitHub repository ${OWNER}/${REPO} does not exist or SWIFT_PACKAGE_TOKEN cannot access it (docs/swift-library.md).`,
    );
  } else if (response.status === 401 || response.status === 403) {
    problems.push(`GitHub refused SWIFT_PACKAGE_TOKEN (${response.status}) for ${OWNER}/${REPO}.`);
  } else if (!response.ok) {
    problems.push(`GitHub answered ${response.status} for ${OWNER}/${REPO}.`);
  } else {
    const info = (await response.json()) as { permissions?: { push?: boolean } };
    if (info.permissions && info.permissions.push !== true) {
      problems.push(`SWIFT_PACKAGE_TOKEN does not have push permission on ${OWNER}/${REPO}.`);
    }
    const tagCheck = await fetch(`${API}/git/ref/tags/${encodeURIComponent(version)}`, { headers });
    if (tagCheck.status === 200) {
      console.log(`${OWNER}/${REPO} already has tag ${version}, so a release skips it.`);
      process.exit(0);
    }
  }
}

if (problems.length > 0) {
  console.error(`Publishing ${PACKAGE_DIR} ${version} would fail:\n${problems.join("\n")}`);
  process.exit(1);
}

if (dryRun) {
  console.log(`Rehearsed: a release would publish ${PACKAGE_DIR} ${version} to ${OWNER}/${REPO}.`);
  process.exit(0);
}

const remote = `https://x-access-token:${token}@github.com/${OWNER}/${REPO}.git`;
const cloneDir = join(tmpdir(), `xds-swift-publish-${Date.now()}`);
await rm(cloneDir, { recursive: true, force: true });
await mkdir(cloneDir, { recursive: true });

try {
  execFileSync("git", ["clone", "--depth", "1", remote, cloneDir], { stdio: "inherit" });
} catch {
  // Empty repository with no default branch yet.
  execFileSync("git", ["init", "-b", "main", cloneDir], { stdio: "inherit" });
  execFileSync("git", ["-C", cloneDir, "remote", "add", "origin", remote], { stdio: "inherit" });
}

for (const entry of await readdir(cloneDir)) {
  if (entry === ".git") continue;
  await rm(join(cloneDir, entry), { recursive: true, force: true });
}
await cp(directory, cloneDir, { recursive: true });

execFileSync("git", ["-C", cloneDir, "config", "user.name", "xds-release"], { stdio: "inherit" });
execFileSync(
  "git",
  ["-C", cloneDir, "config", "user.email", "xds-release@users.noreply.github.com"],
  {
    stdio: "inherit",
  },
);
execFileSync("git", ["-C", cloneDir, "add", "-A"], { stdio: "inherit" });
execFileSync("git", ["-C", cloneDir, "commit", "--allow-empty", "-m", `Release ${version}`], {
  stdio: "inherit",
});
execFileSync("git", ["-C", cloneDir, "tag", "-a", version, "-m", `xds ${version}`], {
  stdio: "inherit",
});
execFileSync("git", ["-C", cloneDir, "push", "origin", "HEAD:main", version], { stdio: "inherit" });
await rm(cloneDir, { recursive: true, force: true });
console.log(`Published ${PACKAGE_DIR} ${version} to ${OWNER}/${REPO}.`);
