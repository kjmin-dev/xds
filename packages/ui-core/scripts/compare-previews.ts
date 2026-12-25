// Compares the design previews of the web apps pixel by pixel: every section at rest and every
// `?open=` overlay, at a desktop and a phone width, in both color modes, in the Google Chrome
// installed on the machine. The apps draw the same data with different libraries, so any
// difference is one library drawing a component differently. The sections are compared as one
// picture of the whole preview, and one by one where that differs. Each app is compared with the
// first, and a project with one web app has nothing to compare. Run it with
// `mise run compare:previews`; it builds each app as it ships and serves the build itself, since a
// page of a build loads a few files where one of a dev server loads several hundred modules, and
// the comparison loads some two hundred pages. It serves them on any free port, or from the port
// given with `--port <port>` on, one per app. Pass `--out <dir>` to write differing PNGs to a
// chosen directory, and `--strict` to disable anti-aliasing tolerance.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { build, type PreviewServer, preview } from "vite";
import { lanes } from "./lanes.ts";
import {
  CHROME,
  type Captured,
  capture,
  captureWhole,
  compareCaptures,
  differingCaptures,
  THEMES,
  type Tolerance,
  WIDTHS,
} from "./preview-capture.ts";

/**
 * Matches the anti-aliasing tolerance in `npm/web/consumer.ts`: Chrome occasionally draws a few
 * edge pixels 1–2 shades apart between identical pages. Anything wider or brighter fails.
 */
const TOLERANCE: Tolerance = { delta: 8, pixels: 32 };

const APPS = [
  // @if web-react
  { name: "react", dir: "apps/web" },
  // @endif
  // @if web-solid
  { name: "solid", dir: "apps/web-solid" },
  // @endif
  // @if web-vue
  { name: "vue", dir: "apps/web-vue" },
  // @endif
  // @if web-svelte
  { name: "svelte", dir: "apps/web-svelte" },
  // @endif
];

const root = join(import.meta.dirname, "../../..");
const portArgument = process.argv.indexOf("--port");
const firstPort = portArgument > 0 ? Number(process.argv[portArgument + 1]) : undefined;
const outArgument = process.argv.indexOf("--out");
const outRaw = outArgument > 0 ? process.argv[outArgument + 1] : undefined;
const strict = process.argv.includes("--strict");
const out = outRaw ? resolve(outRaw) : join(tmpdir(), "acme-preview-compare");

if (APPS.length < 2) {
  console.log("This project has fewer than two web apps, so there is nothing to compare.");
  process.exit(0);
}
if (firstPort !== undefined && !(Number.isInteger(firstPort) && firstPort > 0)) {
  console.error("--port takes the first port to use, such as --port 5180.");
  process.exit(2);
}
if (outArgument > 0 && !outRaw) {
  console.error("--out takes a directory path, such as --out /tmp/preview-differences.");
  process.exit(2);
}

const tolerance = strict ? undefined : TOLERANCE;

// Most of a capture is waiting for the page to be still, so there are more pages at once than cores.
const beside = lanes(8);

/** An app in one width and mode: the whole preview at rest, and its overlays, by name. */
type View = Captured & { url: string; whole: Buffer[] };

const sameWhole = (a: View, b: View) =>
  a.whole.length === b.whole.length &&
  a.whole.every((slice, index) => b.whole[index]?.equals(slice));

const servers: PreviewServer[] = [];
const built = await mkdtemp(join(tmpdir(), "acme-preview-builds-"));
const browser = await chromium.launch(CHROME);
let differences = 0;
try {
  const apps = await Promise.all(
    APPS.map(async (app, index) => {
      const config = {
        root: join(root, app.dir),
        // Not the app's own dist, which another task may be writing or serving.
        build: { outDir: join(built, app.name), emptyOutDir: true },
        logLevel: "error" as const,
      };
      await build(config);
      // Not the app's own port, so that it runs beside the app's dev server.
      const port = firstPort === undefined ? 0 : firstPort + index;
      const server = await preview({ ...config, preview: { port, strictPort: true } });
      servers.push(server);
      const address = server.httpServer.address();
      if (!address || typeof address === "string") throw new Error(`${app.dir}: no port`);
      return { ...app, url: `http://localhost:${address.port}` };
    }),
  );
  await rm(out, { recursive: true, force: true });
  const [first, ...rest] = apps;
  if (!first) throw new Error("no app to compare");
  /** The captures of an app in one width and mode, on a page of their own. */
  const take = (app: { name: string; url: string }, width: number, theme: string): Promise<View> =>
    beside(async () => {
      const page = await browser.newPage({ deviceScaleFactor: 1 });
      const whole = await captureWhole(page, app.url, width, theme);
      const shots = await capture(page, app.url, width, theme, "", { sections: [] });
      await page.close();
      return { ...app, whole, shots };
    });
  /** The same with a capture of every section, to say which of them differ. */
  const takeSections = (view: View, width: number, theme: string): Promise<Captured> =>
    beside(async () => {
      const page = await browser.newPage({ deviceScaleFactor: 1 });
      const sections = await capture(page, view.url, width, theme, "", { overlays: [] });
      await page.close();
      return { name: view.name, shots: new Map([...sections, ...view.shots]) };
    });
  /** Compares an app with the first in one width and mode, once both are captured. */
  const compareView = async (
    reference: Promise<View>,
    app: { name: string; url: string },
    width: number,
    theme: string,
  ) => {
    const views = await Promise.all([reference, take(app, width, theme)]);
    // Previews that are the same as a whole have the same sections. Of two that are not, each
    // section is compared, as an edge may be drawn a shade apart, or the difference lie outside.
    const [mineTaken, theirsTaken] = sameWhole(...views)
      ? views
      : await Promise.all(views.map((view) => takeSections(view, width, theme)));
    if (!mineTaken || !theirsTaken) throw new Error("no captures to compare");
    let retaken: { first: Captured; other: Captured } = { first: mineTaken, other: theirsTaken };
    return beside(async () => {
      const compare = await browser.newPage();
      // A difference is taken again up to twice, so that a late frame or image decode does not
      // flake CI, and only what differs: all of it again takes longer than CI gives the job.
      for (let retake = 1; retake <= 2; retake++) {
        const again = await differingCaptures(compare, retaken.first, retaken.other, tolerance);
        if (again.sections.length + again.overlays.length === 0) break;
        const tab = await browser.newPage({ deviceScaleFactor: 1 });
        const mine = await capture(tab, first.url, width, theme, "", again);
        const theirs = await capture(tab, app.url, width, theme, "", again);
        await tab.close();
        // Taken together, so the pair replaces both sides, for this comparison only.
        retaken = {
          first: { ...retaken.first, shots: new Map([...retaken.first.shots, ...mine]) },
          other: { ...retaken.other, shots: new Map([...retaken.other.shots, ...theirs]) },
        };
      }
      const found = await compareCaptures(
        compare,
        retaken.first,
        retaken.other,
        join(out, `${width}-${theme}`),
        `${width} ${theme}`,
        false,
        tolerance,
      );
      await compare.close();
      return found;
    });
  };
  const found = await Promise.all(
    WIDTHS.flatMap((width) =>
      THEMES.flatMap((theme) => {
        const reference = take(first, width, theme);
        return rest.map((app) => compareView(reference, app, width, theme));
      }),
    ),
  );
  differences = found.reduce((sum, count) => sum + count, 0);
} finally {
  await browser.close();
  await Promise.all(servers.map((server) => server.close()));
  await rm(built, { recursive: true, force: true });
}
console.log(
  differences === 0
    ? `The design previews of ${APPS.map((app) => app.name).join(", ")} are the same.`
    : `${differences} captures differ. Both sides of each are in ${out}.`,
);
process.exitCode = differences === 0 ? 0 : 1;
