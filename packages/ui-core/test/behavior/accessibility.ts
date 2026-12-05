import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { hiddenFromAssistiveTechnology } from "./helpers.ts";

export function describeAccessibility(mount: Mount) {
  describe("Accessibility semantics", () => {
    test("loading buttons report aria-busy and aria-disabled, and toggles report aria-pressed", async () => {
      await mount("accessibility");
      const saving = page.getByRole("button", { name: "Saving" });
      await expect.element(saving).toHaveAttribute("aria-busy", "true");
      await expect.element(saving).toHaveAttribute("aria-disabled", "true");
      // Kept natively enabled so keyboard focus is not lost while the action runs.
      expect((saving.element() as HTMLButtonElement).disabled).toBe(false);

      const deleting = page.getByRole("button", { name: "Deleting" });
      await expect.element(deleting).toHaveAttribute("aria-busy", "true");
      await expect.element(deleting).toHaveAttribute("aria-disabled", "true");

      const bookmark = page.getByRole("button", { name: "Bookmark" });
      await expect.element(bookmark).toHaveAttribute("aria-pressed", "false");
      await bookmark.click();
      await expect.element(bookmark).toHaveAttribute("aria-pressed", "true");
    });

    test("fields expose aria-invalid, describedby, and polite error live regions", async () => {
      await mount("accessibility");
      const email = page.getByRole("textbox", { name: "Email" });
      await expect.element(email).toHaveAttribute("aria-invalid", "true");
      await expect.element(email).toHaveAccessibleDescription("Enter a valid email address.");
      const errorId = email.element().getAttribute("aria-describedby");
      expect(errorId).toBeTruthy();
      const errorNode = errorId ? document.getElementById(errorId) : null;
      expect(errorNode?.getAttribute("aria-live")).toBe("polite");

      const workspace = page.getByRole("textbox", { name: "Workspace" });
      await expect.element(workspace).not.toHaveAttribute("aria-invalid", "true");
      await expect
        .element(workspace)
        .toHaveAccessibleDescription("Shown to everyone on your team.");
    });

    test("banners expose alert/status roles and segmented controls expose horizontal orientation", async () => {
      await mount("accessibility");
      await expect
        .element(page.getByRole("alert"))
        .toMatchTextContent("Changes cannot sync right now.");
      await expect
        .element(page.getByRole("status").filter({ hasText: "Everything is up to date." }))
        .toBeVisible();

      const view = page.getByRole("radiogroup", { name: "View" });
      await expect.element(view).toHaveAttribute("aria-orientation", "horizontal");
    });

    test("a toast live region remains reachable to assistive technology while a modal dialog is open", async () => {
      await mount("accessibility");
      await page.getByRole("button", { name: "Open confirmation" }).click();
      const dialog = page.getByRole("dialog", { name: "Confirm action" });
      await expect.element(dialog).toBeVisible();
      await expect.element(dialog).toHaveAttribute("aria-modal", "true");
      const toastRegion = page.getByRole("status").filter({ hasText: "Background sync finished." });
      await expect.element(toastRegion).toHaveAttribute("aria-live", "polite");
      await expect.element(toastRegion).toHaveAttribute("aria-atomic", "true");
      expect(hiddenFromAssistiveTechnology(toastRegion.element())).toBe(false);
    });
  });
}
