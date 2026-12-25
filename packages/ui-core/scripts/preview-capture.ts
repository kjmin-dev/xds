// Captures a web app's design preview and compares two captures pixel by pixel, in the Google
// Chrome installed on the machine. compare-previews.ts compares the web apps of a project with
// each other; the release build of this repository compares the published packages with them.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright";
import { OVERLAYS } from "../src/preview/page.ts";

/**
 * How Chrome is started to take the captures. Drawn on the GPU, the edges of a curve or a letter
 * depend on what else the GPU has to do, so that the same page comes out in several ways on a
 * busy machine. Drawn on the CPU it comes out the same, byte for byte.
 */
export const CHROME = { channel: "chrome", args: ["--disable-gpu-rasterization"] };

export const WIDTHS = [1280, 390];
export const THEMES = ["light", "dark"];

export type CaptureFilter = {
  sections?: readonly string[];
  overlays?: readonly string[];
};

/** Opens the preview in one width and mode, with an overlay open or at rest, and lets it settle. */
async function load(
  page: Page,
  url: string,
  width: number,
  theme: string,
  query: string,
  open?: string,
) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${url}/design?theme=${theme}${open ? `&open=${open}` : ""}${query}`);
  await page.waitForSelector("main section");
  await settle(page);
  // Spinners and skeletons move: every animation is shown at its first frame.
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = 0;
    }
  });
  if (open) return;
  // The section links stay at the top of the window and would cover the section captured.
  await page.addStyleTag({ content: 'nav[aria-label="Sections"] { position: static !important }' });
}

/**
 * How much of the page one picture of it shows. Chrome draws no picture beyond 16 384 pixels, and
 * the preview is twice as long.
 */
const SLICE = 8000;

/**
 * The whole preview at rest, from its top to its end, in one width and mode. Two apps of which it
 * is the same draw every section the same, and it takes a quarter of the time that a picture of
 * each of the eighty sections does.
 */
export async function captureWhole(page: Page, url: string, width: number, theme: string) {
  await load(page, url, width, theme, "");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const slices: Buffer[] = [];
  for (let y = 0; y < height; y += SLICE) {
    const clip = { x: 0, y, width, height: Math.min(SLICE, height - y) };
    slices.push(await page.screenshot({ fullPage: true, clip }));
  }
  return slices;
}

/** Every section of the preview at rest and every overlay open, by name, in one width and mode. */
export async function capture(
  page: Page,
  url: string,
  width: number,
  theme: string,
  query = "",
  filter?: CaptureFilter,
) {
  const shots = new Map<string, Buffer>();
  if (filter?.sections?.length !== 0) await load(page, url, width, theme, query);
  if (filter?.sections) {
    for (const id of filter.sections) {
      const section = page.locator(`main > section#${id}`);
      if ((await section.count()) === 0) {
        throw new Error(`${url}/design has no section #${id}`);
      }
      shots.set(id, await section.screenshot());
    }
  } else {
    for (const section of await page.locator("main > section").all()) {
      shots.set(`${await section.getAttribute("id")}`, await section.screenshot());
    }
  }
  for (const open of filter?.overlays ?? Object.keys(OVERLAYS)) {
    await load(page, url, width, theme, query, open);
    shots.set(`open=${open}`, await page.screenshot());
  }
  return shots;
}

/**
 * How long the page must stay still to be taken, and the longest it is waited for. An overlay
 * opens in the frame after the first and then animates in, over a fifth of a second; a frame
 * in which nothing changed and nothing animated may still come before it opens, so one quiet
 * frame is not enough.
 */
const QUIET_MS = 150;
const SETTLE_LIMIT_MS = 3000;

/**
 * Waits until the page has its fonts and pictures, and then until it has stayed still for
 * QUIET_MS: nothing added to it or changed in it, and nothing animating that ends. What repeats
 * (a spinner, a skeleton's pulse) never ends, and is stopped at its first frame afterwards.
 */
async function settle(page: Page) {
  await page.evaluate(
    async ({ quiet, limit }) => {
      const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const pictures = () =>
        Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
      await document.fonts.ready;
      await pictures();
      const started = performance.now();
      let changed = started;
      const observer = new MutationObserver(() => {
        changed = performance.now();
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });
      try {
        for (;;) {
          await frame();
          const now = performance.now();
          const moving = document
            .getAnimations()
            .some(
              (animation) =>
                animation.playState === "running" &&
                animation.effect?.getComputedTiming().iterations !== Infinity,
            );
          if (moving) changed = now;
          if (now - changed >= quiet || now - started >= limit) break;
        }
      } finally {
        observer.disconnect();
      }
      // An overlay may have brought pictures of its own.
      await pictures();
      await frame();
    },
    { quiet: QUIET_MS, limit: SETTLE_LIMIT_MS },
  );
}

/** How many pixels of two PNG images differ, counted in the page; -1 when the sizes differ. */
/**
 * Some anti-aliasing is allowed: up to `pixels` pixels that differ by at most `delta` in each
 * channel, at the edge of a curve, which Chrome does not always draw alike. More of them, or one
 * that differs by more, is a difference.
 */
export type Tolerance = { delta: number; pixels: number };

export function differingPixels(page: Page, a: Buffer, b: Buffer, tolerance?: Tolerance) {
  return page.evaluate(
    async ({ a, b, tolerance }) => {
      const pixels = async (png: string) => {
        const image = await createImageBitmap(await (await fetch(png)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
        context?.drawImage(image, 0, 0);
        return context?.getImageData(0, 0, image.width, image.height);
      };
      const [x, y] = [await pixels(a), await pixels(b)];
      if (!x || !y || x.width !== y.width || x.height !== y.height) return -1;
      const [p, q] = [new Uint32Array(x.data.buffer), new Uint32Array(y.data.buffer)];
      let count = 0;
      let slight = 0;
      let large = false;
      for (let i = 0; i < p.length; i++) {
        if (p[i] === q[i]) continue;
        count++;
        if (!tolerance) continue;
        const [u, v] = [p[i] ?? 0, q[i] ?? 0];
        let most = 0;
        for (let shift = 0; shift < 32; shift += 8) {
          most = Math.max(most, Math.abs(((u >>> shift) & 255) - ((v >>> shift) & 255)));
        }
        if (most > tolerance.delta) large = true;
        else slight++;
      }
      return tolerance && !large && slight <= tolerance.pixels ? 0 : count;
    },
    {
      tolerance,
      a: `data:image/png;base64,${a.toString("base64")}`,
      b: `data:image/png;base64,${b.toString("base64")}`,
    },
  );
}

export type Captured = { name: string; shots: Map<string, Buffer> };

/** The captures of two apps that differ, as the filter that takes only those again. */
export async function differingCaptures(
  page: Page,
  first: Captured,
  other: Captured,
  tolerance?: Tolerance,
): Promise<Required<CaptureFilter>> {
  const found = { sections: [] as string[], overlays: [] as string[] };
  for (const [name, shot] of first.shots) {
    const twin = other.shots.get(name);
    // One that only one app has cannot be taken again in the other.
    if (!twin || shot.equals(twin)) continue;
    if ((await differingPixels(page, shot, twin, tolerance)) === 0) continue;
    if (name.startsWith("open=")) found.overlays.push(name.slice("open=".length));
    else found.sections.push(name);
  }
  return found;
}

/**
 * Compares every capture of two apps, writes both sides of each that differs to `dir`, and says
 * which differ, unless `quiet`. Returns how many do.
 */
export async function compareCaptures(
  page: Page,
  first: Captured,
  other: Captured,
  dir: string,
  label: string,
  quiet = false,
  tolerance?: Tolerance,
): Promise<number> {
  let differences = 0;
  // Every capture of either app, so that one only the other app has is reported too.
  for (const name of new Set([...first.shots.keys(), ...other.shots.keys()])) {
    const shot = first.shots.get(name);
    const twin = other.shots.get(name);
    const count =
      shot && twin
        ? shot.equals(twin)
          ? 0
          : await differingPixels(page, shot, twin, tolerance)
        : -1;
    if (count === 0) continue;
    differences++;
    if (quiet) continue;
    await mkdir(dir, { recursive: true });
    if (shot) await writeFile(join(dir, `${name}-${first.name}.png`), shot);
    if (twin) await writeFile(join(dir, `${name}-${other.name}.png`), twin);
    const what = !shot
      ? `only ${other.name} has it`
      : !twin
        ? `only ${first.name} has it`
        : count < 0
          ? "a different size"
          : `${count} pixels differ`;
    console.log(`${label} ${name}: ${what}, between ${first.name} and ${other.name}`);
  }
  return differences;
}
