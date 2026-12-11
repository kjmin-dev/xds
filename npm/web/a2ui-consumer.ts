// The A2UI extension's external consumer check: what must pass before @xds/a2ui-react joins a
// release (docs/a2ui.md, A2).
//
//   node npm/web/a2ui-consumer.ts [--skip-build] [--full]
//
// It packs the web packages that build.ts builds, installs @xds/a2ui-react with @xds/react and
// A2UI's renderer with npm into a new React app outside this repository, with Vite and nothing of
// xds's tooling, and draws every recorded case there from the package's `./preview`. It then
// compares each case, pixel by pixel in the Google Chrome installed on the machine, with the same
// case on the package's development page in this repository (packages/a2ui-react/dev), at a
// desktop and a phone width, in both color modes. The two pages draw the same streams with the
// same components, so a difference is the published package drawing differently from its
// sources: a stylesheet left out, a token renamed in one place and not another, or a module the
// build changed.
//
// It then runs the package's MCP App, the one page a host serves, in the host of the MCP Apps
// specification's own SDK (a2ui-mcp-host.ts).

import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { chromium, type Page } from "playwright";
import type * as Vite from "vite";
import type { InlineConfig, ViteDevServer } from "vite";
import {
  type Captured,
  compareCaptures,
  THEMES,
  type Tolerance,
  WIDTHS,
} from "../../packages/ui-core/scripts/preview-capture.ts";
import { checkMcpApp } from "./a2ui-mcp-host.ts";

const root = resolve(import.meta.dirname, "../..");
const here = import.meta.dirname;
const { values: options } = parseArgs({
  options: {
    "skip-build": { type: "boolean", default: false },
    full: { type: "boolean", default: false },
  },
});
const SMOKE_CASES = ["booking", "confirm", "basic-form"] as const;
const dist = join(root, "npm/dist/web");
const extension = join(root, "packages/a2ui-react");
const work = join(tmpdir(), "xds-a2ui-consumer");
const out = join(tmpdir(), "xds-a2ui-consumer-compare");

/** As the web library's check allows: a few pixels at the edge of a curve, a shade apart. */
const TOLERANCE: Tolerance = { delta: 8, pixels: 16 };

function run(command: string, args: string[], cwd: string) {
  execFileSync(command, args, { cwd, stdio: ["ignore", "inherit", "inherit"] });
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

/** Packs each package the app installs, as npm would publish it. */
async function pack(): Promise<Record<string, string>> {
  const tarballs: Record<string, string> = {};
  const destination = join(work, "tarballs");
  await mkdir(destination, { recursive: true });
  for (const key of ["tokens", "core", "react", "a2ui"]) {
    const output = execFileSync(
      "npm",
      ["pack", join(dist, key), "--pack-destination", destination, "--json"],
      { encoding: "utf8" },
    );
    const [packed] = JSON.parse(output) as { name: string; filename: string }[];
    if (!packed) throw new Error(`npm pack ${key} printed nothing`);
    tarballs[packed.name] = join(destination, packed.filename);
  }
  return tarballs;
}

/** The app's entry: the development page's, from the published packages. */
const MAIN = `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Preview } from "@xds/a2ui-react/preview";
import "@xds/react/styles.css";
import "@xds/react/page.css";
import "@xds/a2ui-react/styles.css";
import "./page.css";

const name = new URLSearchParams(location.search).get("case") ?? undefined;

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <main>
      <Preview name={name} />
    </main>
  </StrictMode>,
);
`;

/** A new app with nothing but React, Vite, A2UI's renderer and the packed packages. */
async function consumerApp(tarballs: Record<string, string>) {
  const dir = join(work, "app");
  await mkdir(join(dir, "src"), { recursive: true });
  const source = await readJson<{ devDependencies: Record<string, string> }>(
    join(extension, "package.json"),
  );
  const web = await readJson<{ devDependencies: Record<string, string> }>(
    join(root, "apps/web/package.json"),
  );
  const version = (from: Record<string, string>, name: string) => {
    const pinned = from[name];
    if (!pinned) throw new Error(`no version of ${name}`);
    return pinned;
  };
  const catalog = await readFile(join(root, "pnpm-workspace.yaml"), "utf8");
  const pin = (name: string) => {
    const match = catalog.match(new RegExp(`^\\s+"?${name}"?:\\s*(\\S+)`, "m"));
    if (!match?.[1]) throw new Error(`the catalog has no ${name}`);
    return match[1];
  };
  const own = (name: string) => `file:${tarballs[name]}`;
  // The packages depend on each other by version, which no registry has yet: npm takes the packed
  // ones instead.
  const library = {
    "@xds/core": own("@xds/core"),
    "@xds/tokens": own("@xds/tokens"),
    "@xds/react": own("@xds/react"),
  };
  await writeFile(
    join(dir, "package.json"),
    `${JSON.stringify(
      {
        name: "xds-a2ui-consumer",
        private: true,
        type: "module",
        dependencies: {
          react: pin("react"),
          "react-dom": pin("react-dom"),
          "@a2ui/react": version(source.devDependencies, "@a2ui/react"),
          "@a2ui/web_core": version(source.devDependencies, "@a2ui/web_core"),
          zod: version(source.devDependencies, "zod"),
          "@xds/a2ui-react": own("@xds/a2ui-react"),
          ...library,
        },
        devDependencies: {
          vite: version(web.devDependencies, "vite"),
          "@vitejs/plugin-react": version(web.devDependencies, "@vitejs/plugin-react"),
        },
        overrides: library,
      },
      null,
      2,
    )}\n`,
  );
  const index = await readFile(join(extension, "dev/index.html"), "utf8");
  await writeFile(join(dir, "index.html"), index.replace("./main.tsx", "/src/main.jsx"));
  await writeFile(join(dir, "src/main.jsx"), MAIN);
  // The development page's layout, under the library's name.
  const page = await readFile(join(extension, "dev/page.css"), "utf8");
  await writeFile(join(dir, "src/page.css"), page.replaceAll("acme", "xds"));
  await writeFile(
    join(dir, "vite.config.js"),
    `import react from "@vitejs/plugin-react";\nexport default { plugins: [react()] };\n`,
  );
  run("npm", ["install", "--prefer-offline", "--no-audit", "--no-fund", "--loglevel=error"], dir);
  return dir;
}

/** A dev server of the Vite that `dir` installs. */
async function devServer(dir: string, config: InlineConfig) {
  const vite = (await import(
    pathToFileURL(createRequire(join(dir, "package.json")).resolve("vite")).href
  )) as typeof Vite;
  return vite.createServer({ logLevel: "error", ...config, server: { port: 0 } });
}

async function listen(server: ViteDevServer, servers: ViteDevServer[]) {
  servers.push(await server.listen());
  const address = server.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("a dev server has no port");
  return `http://localhost:${address.port}`;
}

/** Every case, drawn alone at one width in one color mode. */
async function capture(page: Page, url: string, cases: string[], width: number, theme: string) {
  const shots = new Map<string, Buffer>();
  for (const name of cases) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${url}/?case=${name}&theme=${theme}`);
    // Attached, not visible: a dialog's host element draws nothing of its own.
    await page.waitForSelector(`section[data-case="${name}"] > *`, { state: "attached" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle");
    // A dialog the stream opens animates in.
    await page.waitForTimeout(800);
    // A full-page picture of a page taller than the window draws the rest beyond it, where Chrome
    // rasterizes an edge at a fractional position differently from one picture to the next: the
    // window is made as tall as the page.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    if (height > 900) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
    }
    // Spinners move: every animation is shown at its first frame.
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = 0;
      }
    });
    shots.set(name, await page.screenshot({ fullPage: true }));
  }
  return shots;
}

if (!options["skip-build"]) run("node", [join(here, "build.ts")], root);
await rm(work, { recursive: true, force: true });
await rm(out, { recursive: true, force: true });
await mkdir(work, { recursive: true });

const tarballs = await pack();
const app = await consumerApp(tarballs);
// The cases' names, from the data both pages draw: a file each, named after its case.
const allCases = (await readdir(join(root, "a2ui/cases")))
  .filter((file) => file.endsWith(".json"))
  .map((file) => file.slice(0, -".json".length))
  .toSorted();
if (allCases.length === 0) throw new Error("a2ui/cases has no cases");
const cases = options.full
  ? allCases
  : SMOKE_CASES.map((name) => {
      if (!allCases.includes(name)) {
        throw new Error(`a2ui/cases has no "${name}" smoke case`);
      }
      return name;
    });

const servers: ViteDevServer[] = [];
const browser = await chromium.launch({ channel: "chrome" });
let differences = 0;
try {
  const library = await listen(await devServer(app, { root: app }), servers);
  const reference = await listen(
    await devServer(extension, { configFile: join(extension, "vite.config.ts") }),
    servers,
  );
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const compare = await browser.newPage();
  for (const width of WIDTHS) {
    for (const theme of THEMES) {
      const title = `${width} ${theme}:`;
      const where = join(out, `${width}-${theme}`);
      const both = async (tab: Page) =>
        [
          { name: "workspace", shots: await capture(tab, reference, cases, width, theme) },
          { name: "package", shots: await capture(tab, library, cases, width, theme) },
        ] as const;
      let [first, other]: readonly [Captured, Captured] = await both(page);
      // A frame may rasterize a moment later in one capture than in the other: a pair that
      // differs is taken again, twice at most, in a new tab. A real difference stays.
      let found = await compareCaptures(compare, first, other, where, title, true, TOLERANCE);
      for (let retake = 1; found > 0 && retake <= 2; retake++) {
        const tab = await browser.newPage({ deviceScaleFactor: 1 });
        [first, other] = await both(tab);
        await tab.close();
        found = await compareCaptures(compare, first, other, where, title, retake < 2, TOLERANCE);
      }
      differences += found;
    }
  }
  // The page a host serves as an MCP App, in the specification's own host.
  await checkMcpApp(browser, work, app, async (directory) =>
    listen(await devServer(app, { root: directory, configFile: false }), servers),
  );
} finally {
  await browser.close();
  await Promise.all(servers.map((server) => server.close()));
}
console.log(
  differences === 0
    ? `@xds/a2ui-react draws the ${cases.length} cases as its sources do, at ${WIDTHS.join(" and ")} px in both color modes, and its MCP App runs in the specification's host.`
    : `${differences} captures differ. Both sides of each are in ${out}.`,
);
process.exitCode = differences === 0 ? 0 : 1;
