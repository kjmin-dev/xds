import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { LINKS } from "../scenarios/link.ts";

export function describeLink(mount: Mount) {
  describe("Link", () => {
    test("a link is named by its text, and an external one opens in a new tab", async () => {
      await mount("link");
      const inPage = page.getByRole("link", { name: LINKS.page, exact: true });
      await expect.element(inPage).toHaveAttribute("href", "#top");
      await expect.element(inPage).not.toHaveAttribute("target");
      const external = page.getByRole("link", { name: LINKS.external, exact: true });
      await expect.element(external).toHaveAttribute("target", "_blank");
      // The new tab must not reach back to this page through window.opener.
      expect(external.element().getAttribute("rel")?.split(/\s+/)).toContain("noopener");
      // The icon after the text is decoration: the text alone names the link.
      const icon = external.element().querySelector("svg");
      expect(icon?.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    test("a link without an address calls onPress, from the pointer and the keyboard", async () => {
      await mount("link");
      const action = page.getByRole("link", { name: LINKS.action, exact: true });
      await userEvent.tab();
      await userEvent.tab();
      await userEvent.tab();
      await expect.element(action).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Presses: 1")).toBeVisible();
      await action.click();
      await expect.element(page.getByText("Presses: 2")).toBeVisible();
    });

    test("a disabled link is reported as unavailable, takes no focus and ignores presses", async () => {
      await mount("link");
      const disabled = page.getByRole("link", { name: LINKS.disabled, exact: true });
      await expect.element(disabled).toHaveAttribute("aria-disabled", "true");
      await expect.element(disabled).not.toHaveAttribute("href");
      for (let step = 0; step < 4; step += 1) await userEvent.tab();
      await expect.element(page.getByRole("button", { name: "After" })).toHaveFocus();
      // Forced: without it, the click waits for the link to become enabled.
      await disabled.click({ force: true });
      await expect.element(page.getByText("Presses: 0")).toBeVisible();
    });
  });
}
