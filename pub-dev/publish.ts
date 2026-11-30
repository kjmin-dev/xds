// Publishes the Flutter library's package to pub.dev for a release, or rehearses it:
//
//   node pub-dev/publish.ts [--dry-run]
//
// It publishes pub-dev/dist/xds_ui, the directory build.ts wrote and the consumer check
// consumed. A version pub.dev already has is skipped, so a rerun publishes nothing twice.
// pub.dev keeps every version it publishes: one can be retracted for a week, never replaced.
//
// pub.dev takes a release from this repository's workflow by automated publishing: in a job
// with the `id-token: write` permission, GitHub issues a token for pub.dev that names the
// repository and the tag, and pub.dev accepts it when the package's admin page lets this
// repository publish for a tag that matches `v{{version}}`. No secret is involved. Outside
// GitHub Actions, it publishes with the credentials of `flutter pub login`. pub.dev creates a
// package only for a person, so the first version of the package is published that way, by
// hand, and automated publishing is turned on after it (docs/flutter-library.md).
//
// With --dry-run nothing is published: pub validates the package, and the rehearsal checks
// what it can of the publishing. pub.dev must have the package, since the workflow cannot
// create it, and in GitHub Actions the job must get a token for pub.dev that names this
// repository. pub.dev accepts such a token only from a tag's push, so a rehearsal, which is
// started by hand, cannot have pub.dev accept it.

import { join } from "node:path";
import { parseArgs } from "node:util";
import { root, run } from "../maven/build.ts";
import { releaseVersion } from "../npm/release-version.ts";
import { PACKAGE, flutter, ownRepository } from "./build.ts";

const API = "https://pub.dev/api";
const HEADERS = {
  Accept: "application/vnd.pub.v2+json",
  // pub.dev asks automated clients to name themselves.
  "User-Agent": "xds-release (https://github.com/kjmin-dev/xds)",
};

const { values } = parseArgs({ options: { "dry-run": { type: "boolean", default: false } } });
const dryRun = values["dry-run"];
const version = await releaseVersion(root);
const directory = join(root, "pub-dev/dist", PACKAGE);

/** Whether pub.dev answers 200 for the path, or 404; anything else fails. */
async function exists(path: string): Promise<boolean> {
  const response = await fetch(`${API}/${path}`, { headers: HEADERS });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`pub.dev answered ${response.status} for ${path}`);
  return true;
}

/**
 * The token GitHub Actions issues this job for pub.dev, and what it says: the repository, the
 * event and the ref. Undefined outside GitHub Actions, or in a job that may not ask for one.
 */
async function githubToken() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const request = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !request) return undefined;
  const response = await fetch(`${url}&audience=${encodeURIComponent("https://pub.dev")}`, {
    headers: { Authorization: `bearer ${request}` },
  });
  if (!response.ok) throw new Error(`GitHub issued no token for pub.dev (${response.status})`);
  const { value } = (await response.json()) as { value: string };
  const claims = JSON.parse(Buffer.from(value.split(".")[1] ?? "", "base64url").toString()) as {
    repository?: string;
    event_name?: string;
    ref?: string;
  };
  return { value, claims };
}

const inActions = process.env.GITHUB_ACTIONS === "true";
const problems: string[] = [];

// pub's own validation of what it would upload, which fails on a warning.
await ownRepository(directory);
run(flutter(), ["pub", "publish", "--dry-run"], directory);

if (!(await exists(`packages/${PACKAGE}`))) {
  const first = `pub.dev has no ${PACKAGE}, and a workflow cannot create a package: publish its first version by hand (docs/flutter-library.md).`;
  // By hand, this is how the first version is published.
  if (inActions) problems.push(first);
  else console.log(`pub.dev has no ${PACKAGE} yet: this publishes its first version.`);
} else if (await exists(`packages/${PACKAGE}/versions/${version}`)) {
  console.log(`${PACKAGE} ${version} is already on pub.dev, so a release skips it.`);
  process.exit(0);
}

const token = inActions ? await githubToken() : undefined;
if (inActions && !token) {
  problems.push(
    "GitHub issued this job no token: give the job the id-token: write permission, which pub.dev's automated publishing needs.",
  );
} else if (token && token.claims.repository !== process.env.GITHUB_REPOSITORY) {
  problems.push(
    `GitHub's token names ${token.claims.repository ?? "no repository"}, not ${process.env.GITHUB_REPOSITORY}.`,
  );
} else if (token) {
  const from = `${token.claims.event_name} of ${token.claims.ref}`;
  console.log(
    dryRun
      ? `GitHub issues this job a token for pub.dev (${from}); pub.dev accepts one only from a tag's push.`
      : `Publishing with GitHub's token for pub.dev (${from}).`,
  );
}

if (problems.length > 0) {
  console.error(`Publishing ${PACKAGE} ${version} would fail:\n${problems.join("\n")}`);
  process.exit(1);
}
if (dryRun) {
  console.log(`Rehearsed: a release would publish ${PACKAGE} ${version}.`);
  process.exit(0);
}

if (token) {
  // pub reads the token from the variable it is told of, for pub.dev only.
  run(flutter(), ["pub", "token", "add", "https://pub.dev", "--env-var", "PUB_TOKEN"], directory);
}
run(flutter(), ["pub", "publish", "--force"], directory, token ? { PUB_TOKEN: token.value } : {});
console.log(`Published ${PACKAGE} ${version}.`);
