import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";
import { reactNativeWebPlugin } from "./scripts/react-native-web.ts";

// The touch-only examples of the component pages, checked in the browser as the frame on the
// page draws them: the same components, through the same resolution of React Native to
// react-native-web as the site's build. And the preview tabs of the pages with pictures from the
// real clients, as Astro renders them before the tests start. The `.test.ts` files beside them
// run in Node (`node --test`).
/**
 * A mouse drag straight down from `x`, `y` in the test's frame, moved by the browser itself: a
 * sheet's drag is recognized by Gesture Handler from pointer events, and a pointer it captures
 * has to be one the browser has, so events made in the page cannot stand in for it. Ten steps,
 * 30 ms apart, slowly enough not to be a flick.
 */
const dragDown: BrowserCommand<
  [x: number, y: number, distance: number, release?: boolean]
> = async (context, x, y, distance, release = true) => {
  const frame = await (await context.frame()).frameElement();
  const box = await frame.boundingBox();
  if (!box) throw new Error("the test's frame is not on the page");
  const scale =
    box.width / (await frame.evaluate((element: HTMLIFrameElement) => element.clientWidth));
  const at = (dy: number) => [box.x + x * scale, box.y + (y + dy) * scale] as const;
  const { mouse } = context.page;
  await mouse.move(...at(0));
  await mouse.down();
  for (let step = 1; step <= 10; step++) {
    await new Promise((resolve) => setTimeout(resolve, 30));
    await mouse.move(...at((distance * step) / 10));
  }
  if (release) await mouse.up();
};

const releasePointer: BrowserCommand<[]> = async (context) => {
  await context.page.mouse.up();
};

export default defineConfig({
  plugins: [
    {
      name: "native-glass-test-hosts",
      enforce: "pre",
      transform(code, id) {
        // The docs render Glass.web.tsx. Only this regression exercises the actual native
        // material component with UIKit/Expo hosts replaced by distinct browser elements. The
        // component requires the Expo modules inside a `try`, as optional peers, so each
        // require becomes the stand-ins.
        if (!id.endsWith("/packages/ui-native/src/Glass.tsx")) return null;
        const hosts = fileURLToPath(new URL("./test/fixtures/glass-hosts.tsx", import.meta.url));
        const replaced = code.replaceAll(
          /require\("(expo|expo-blur|expo-glass-effect|expo-linear-gradient)"\)/g,
          "glassHosts",
        );
        if (replaced === code) throw new Error("Glass.tsx no longer requires the Expo modules");
        return `import * as glassHosts from ${JSON.stringify(hosts)};\n${replaced}`;
      },
    },
    reactNativeWebPlugin(),
  ],
  // The glass test replaces Glass.tsx's requires of these with its stand-ins, so nothing loads
  // them; prebundling them for the browser would fail on Expo's native-only exports.
  optimizeDeps: {
    exclude: [
      "expo",
      "expo-blur",
      "expo-document-picker",
      "expo-glass-effect",
      "expo-haptics",
      "expo-linear-gradient",
    ],
  },
  test: {
    name: "browser",
    include: ["test/**/*.test.tsx"],
    globalSetup: ["test/render-previews.ts"],
    browser: {
      enabled: true,
      headless: true,
      // The Google Chrome installed on the machine, which GitHub's runners have too, so that
      // nothing downloads a browser.
      provider: playwright({ launchOptions: { channel: "chrome" } }),
      instances: [{ browser: "chromium" }],
      // The screen inside the phone frame on a wide page.
      viewport: { width: 370, height: 620 },
      screenshotFailures: false,
      commands: { dragDown, releasePointer },
    },
  },
});
