// Publishes one channel's, extension's or CLI's npm packages for a release, or rehearses it:
//
//   node npm/publish.ts <cli|web|react-native|a2ui-react> [--dry-run]
//
// Every package is under the @xds scope: nothing of xds is published under a name of its own.
// The packages are the ones the channel's build wrote under npm/dist, and they go out in
// dependency order, under `latest`; a prerelease version goes out under `next`.
// A version npm already has is skipped, so a rerun after a partial failure publishes the rest.
//
// A package publishes by npm's trusted publishing where npm lets this repository's release
// workflow publish it: in a job with the `id-token: write` permission, GitHub issues an ID token
// for npm that names the repository and the workflow, and npm exchanges it for a token that may
// publish that one package for an hour. Such a package is published with provenance. A package
// npm does not let the workflow publish, as a new one that npm does not have yet, publishes with
// NPM_TOKEN, which npm stops taking for publishing in January 2027 (docs/cli.md, "Trusted
// publishing on npm"). Either goes to npm through a configuration file of this run's own, so a
// run on a developer's machine never reads or changes their npm configuration.
//
// With --dry-run nothing is published: npm packs each package as it would publish it, and each
// package must have a way to be published. npm must exchange the workflow's ID token for one,
// which mints a token that is never used, or else take NPM_TOKEN. The rehearsal fails when a
// package has neither, after it has packed every package, and warns for each one that still
// needs NPM_TOKEN.

import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { npmDistTag } from "./channels.ts";
import { CLI_PLATFORMS } from "./cli/platforms.ts";
import { releaseVersion } from "./release-version.ts";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "npm/dist");
const REGISTRY = "https://registry.npmjs.org/";

type Channel = {
  id: "cli" | "web" | "react-native" | "a2ui-react";
  packages: () => Promise<string[]>;
};

const CHANNELS: Record<string, Channel> = {
  // The five platform binary packages first, then `@xds/cli`, which lists them as optional
  // dependencies.
  cli: {
    id: "cli",
    packages: async () => [
      ...CLI_PLATFORMS.map((platform) => join(dist, "cli", platform.dir)),
      join(dist, "cli", "cli"),
    ],
  },
  // The tokens, then what the frameworks share, then the frameworks.
  web: {
    id: "web",
    packages: async () =>
      ["tokens", "core", "react", "solid", "vue", "svelte"].map((name) => join(dist, "web", name)),
  },
  "react-native": {
    id: "react-native",
    packages: async () => [join(dist, "react-native/package")],
  },
  // Built with the web packages, into npm/dist/web, and published after them.
  "a2ui-react": {
    id: "a2ui-react",
    packages: async () => [join(dist, "web", "a2ui")],
  },
};

const { values, positionals } = parseArgs({
  options: { "dry-run": { type: "boolean", default: false } },
  allowPositionals: true,
});
const channel = CHANNELS[positionals[0] ?? ""];
if (!channel || positionals.length !== 1) {
  console.error(`Usage: node npm/publish.ts <${Object.keys(CHANNELS).join("|")}> [--dry-run]`);
  process.exit(1);
}
const dryRun = values["dry-run"];
const version = await releaseVersion(root);
const tag = npmDistTag(version);

// GitHub Actions gives a secret that is not set as an empty variable.
const npmToken = process.env.NPM_TOKEN || undefined;

const work = await mkdtemp(join(tmpdir(), "xds-npm-publish-"));
// Two configuration files: one that reads npm anonymously, and one that authenticates with the
// token in XDS_NPM_AUTH. The file names the variable, so no token is ever written to disk.
const anonymous = join(work, "anonymous.npmrc");
const authenticated = join(work, "authenticated.npmrc");
await writeFile(anonymous, `registry=${REGISTRY}\n`);
await writeFile(
  authenticated,
  `registry=${REGISTRY}\n//registry.npmjs.org/:_authToken=\${XDS_NPM_AUTH}\n`,
);

/** Runs npm outside the repository, so that no project configuration applies. */
function npm(
  args: string[],
  { output = "pipe", token }: { output?: "pipe" | "inherit"; token?: string } = {},
) {
  const env = {
    ...process.env,
    npm_config_userconfig: token ? authenticated : anonymous,
    XDS_NPM_AUTH: token ?? "",
  };
  const result = spawnSync("npm", [...args, "--registry", REGISTRY], {
    cwd: work,
    env,
    encoding: "utf8",
    stdio: ["ignore", output, output],
  });
  if (result.error) throw result.error;
  return result;
}

/** Whether npm has this version of the package: a missing package or version is a 404. */
function published(name: string, version: string): boolean {
  const result = npm(["view", `${name}@${version}`, "version"]);
  if (result.status === 0) return result.stdout.trim() === version;
  if (/\bE404\b/.test(result.stderr)) return false;
  throw new Error(`npm could not look up ${name}@${version}:\n${result.stderr.trim()}`);
}

/**
 * An ID token for npm from GitHub Actions, or why there is none. A token lives a few minutes,
 * so each package asks for its own.
 */
async function idToken(): Promise<{ token: string } | { none: string }> {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const bearer = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!url || !bearer) {
    return {
      none: process.env.GITHUB_ACTIONS
        ? "the job lacks the id-token: write permission"
        : "this is not a GitHub Actions run",
    };
  }
  const request = new URL(url);
  request.searchParams.set("audience", "npm:registry.npmjs.org");
  const response = await fetch(request, {
    headers: { Accept: "application/json", Authorization: `Bearer ${bearer}` },
  });
  if (!response.ok) return { none: `GitHub issued no ID token (${response.status})` };
  return { token: ((await response.json()) as { value: string }).value };
}

/**
 * A token that may publish this one package, from npm's trusted publishing, or why npm refused:
 * a package npm does not have answers 404, and one whose trusted publishers do not include this
 * repository's release workflow answers 401.
 */
async function trusted(name: string): Promise<{ token: string } | { refused: string }> {
  const id = await idToken();
  if ("none" in id) return { refused: id.none };
  const response = await fetch(
    `${REGISTRY}-/npm/v1/oidc/token/exchange/package/${name.replace("/", "%2F")}`,
    { method: "POST", headers: { Authorization: `Bearer ${id.token}` } },
  );
  if (response.ok) return { token: ((await response.json()) as { token: string }).token };
  const body = (await response.text()).trim();
  return { refused: `npm refused the exchange (${response.status}${body ? `: ${body}` : ""})` };
}

/** Whether npm takes NPM_TOKEN, asked once: undefined when it does, else why not. */
let tokenProblem: string | undefined | null = null;
function npmTokenProblem(): string | undefined {
  if (tokenProblem !== null) return tokenProblem;
  if (!npmToken) tokenProblem = "NPM_TOKEN is not set";
  else {
    const whoami = npm(["whoami"], { token: npmToken });
    if (whoami.status === 0) {
      console.log(`npm accepts NPM_TOKEN, a token of ${whoami.stdout.trim()}.`);
      tokenProblem = undefined;
    } else tokenProblem = `npm does not accept NPM_TOKEN:\n${whoami.stderr.trim()}`;
  }
  return tokenProblem;
}

/** Says something a GitHub Actions run shows as a warning on its summary. */
function warn(message: string) {
  console.log(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `Warning: ${message}`);
}

const problems: string[] = [];
try {
  for (const dir of await channel.packages()) {
    const manifest = JSON.parse(await readFile(join(dir, "package.json"), "utf8")) as {
      name: string;
      version: string;
    };
    // Every package of a release carries the crate's version: another one is a stale build.
    if (manifest.version !== version) {
      throw new Error(
        `${dir} is ${manifest.name}@${manifest.version}, not ${version}: build it again`,
      );
    }
    if (published(manifest.name, version)) {
      console.log(`${manifest.name}@${version} is already published, so a release skips it.`);
      continue;
    }

    const exchange = await trusted(manifest.name);
    let token: string | undefined;
    const args = ["publish", dir, "--access", "public", "--tag", tag];
    if ("token" in exchange) {
      console.log(`npm lets this workflow publish ${manifest.name} by trusted publishing.`);
      token = exchange.token;
      args.push("--provenance");
    } else {
      const problem = npmTokenProblem();
      if (problem) {
        const reason = `${manifest.name}: trusted publishing is not set up (${exchange.refused}), and ${problem}.`;
        if (!dryRun) throw new Error(`npm would refuse to publish ${reason}`);
        problems.push(reason);
      } else {
        token = npmToken;
        warn(
          `${manifest.name} publishes with NPM_TOKEN, since trusted publishing is not set up for it (${exchange.refused}). npm stops taking such tokens for publishing in January 2027: see "Trusted publishing on npm" in docs/cli.md.`,
        );
      }
    }

    if (dryRun) args.push("--dry-run");
    if (npm(args, { output: "inherit", token }).status !== 0) {
      throw new Error(`npm publish ${dryRun ? "--dry-run " : ""}failed for ${manifest.name}`);
    }
  }
} finally {
  await rm(work, { recursive: true, force: true });
}

if (problems.length > 0) {
  console.error(
    `The packages were packed, but publishing them would fail:\n${problems.join("\n")}`,
  );
  process.exit(1);
}
if (dryRun)
  console.log(`Rehearsed: a release would publish these packages under the \`${tag}\` tag.`);
