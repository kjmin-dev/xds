import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The implementations are tested with the stylesheet the components ship with, as the
  // components' own behavior tests are: what is visible, and what takes a press, depends on it.
  plugins: [tailwindcss()],
  test: {
    name: "browser",
    include: ["test/**/*.test.{ts,tsx}"],
    browser: {
      enabled: true,
      headless: true,
      // The Google Chrome installed on the machine, as for the component libraries' tests.
      provider: playwright({
        launchOptions: { channel: "chrome" },
        contextOptions: { locale: "en-US" },
      }),
      instances: [{ browser: "chromium" }],
      screenshotFailures: false,
    },
  },
});
