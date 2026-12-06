// The built web app in the shell: served from app://, under its Content Security Policy, with
// the design preview reachable by address and by the app's own links. `SCREENSHOTS=<dir>` also
// saves the preview in light and dark mode there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { _electron } from "playwright";

const SCREENSHOTS = process.env.SCREENSHOTS;

for (const theme of ["light", "dark"]) {
  test(`the design preview in ${theme} mode`, async () => {
    const app = await _electron.launch({
      args: [".", "--path", `/design?theme=${theme}`],
      cwd: fileURLToPath(new URL("..", import.meta.url)),
    });
    try {
      const page = await app.firstWindow();
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.getByRole("heading", { name: "Acme design system" }).waitFor();
      assert.ok(page.url().startsWith("app://acme/design"), page.url());
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
      if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/design-${theme}.png` });

      // Back to the app and to the preview again, the way a person would go.
      await page.getByRole("link", { name: "Back to the app" }).click();
      await page.getByRole("button", { name: "Open the design preview" }).click();
      await page.getByRole("heading", { name: "Acme design system" }).waitFor();

      // Keyboard focus, modal semantics, and live regions hold inside the Electron shell.
      if (theme === "light") {
        const opener = page.getByRole("button", { name: "Delete the report" });
        await opener.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog", { name: "Delete the weekly report?" });
        await dialog.waitFor();
        assert.equal(await dialog.getAttribute("aria-modal"), "true");
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        assert.equal(
          await page.evaluate(() => document.activeElement?.textContent?.trim()),
          "Delete the report",
        );

        await page.getByRole("button", { name: "Delete a draft" }).click();
        const status = page.locator('[role="status"][aria-live="polite"][aria-atomic="true"]', {
          hasText: "The draft was deleted.",
        });
        await status.waitFor();

        // Drawer opens via keyboard, exposes modal dialog semantics, and returns focus on Escape.
        const drawerOpener = page.getByRole("button", { name: "Open details" });
        await drawerOpener.focus();
        await page.keyboard.press("Enter");
        const drawer = page.getByRole("dialog", { name: "Project details" });
        await drawer.waitFor();
        assert.equal(await drawer.getAttribute("aria-modal"), "true");
        await page.keyboard.press("Escape");
        await drawer.waitFor({ state: "hidden" });
        assert.equal(
          await page.evaluate(() => document.activeElement?.textContent?.trim()),
          "Open details",
        );

        // Popover opens via keyboard and returns focus to its trigger on Escape.
        const popoverOpener = page.locator("#menu").getByRole("button", { name: "Share" });
        await popoverOpener.focus();
        await page.keyboard.press("Enter");
        const popover = page.getByRole("dialog", { name: "Share the report" });
        await popover.waitFor();
        await page.keyboard.press("Escape");
        await popover.waitFor({ state: "hidden" });
        assert.equal(
          await page.evaluate(() => document.activeElement?.textContent?.trim()),
          "Share",
        );

        // TreeView exposes tree/treeitem roles and toggles branch expansion with arrow keys.
        const tree = page.getByRole("tree", { name: "Project files" });
        await tree.waitFor();
        const branch = tree.getByRole("treeitem", { name: "Design" }).first();
        assert.equal(await branch.getAttribute("aria-expanded"), "true");
        await branch.focus();
        await page.keyboard.press("ArrowLeft");
        assert.equal(await branch.getAttribute("aria-expanded"), "false");
        await page.keyboard.press("ArrowRight");
        assert.equal(await branch.getAttribute("aria-expanded"), "true");
      }

      // The page runs like a web page: no Node.js, and no leaving the app for a website.
      assert.equal(
        await page.evaluate(() => "require" in globalThis || "process" in globalThis),
        false,
      );
      await page.evaluate(() => {
        location.href = "http://example.com/";
      });
      await page.waitForTimeout(300);
      assert.ok(page.url().startsWith("app://acme/"), page.url());
      assert.deepEqual(errors, []);

      // Every address is a page of the app, a dot in it too, and a file that is missing or a
      // broken escape is not. After the check of the console, where the two are errors.
      const served = await page.evaluate(async () => {
        const html = { headers: { accept: "text/html" } };
        const response = await fetch("/users/jane.doe", html);
        return {
          page: [response.status, response.headers.get("content-type")],
          missing: (await fetch("/assets/missing.js")).status,
          broken: (await fetch("/%E0%A4%A", html)).status,
        };
      });
      assert.deepEqual(served, {
        page: [200, "text/html; charset=utf-8"],
        missing: 404,
        broken: 400,
      });
    } finally {
      await app.close();
    }
  });
}
