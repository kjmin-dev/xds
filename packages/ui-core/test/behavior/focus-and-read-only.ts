import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeFocusAndReadOnly(mount: Mount) {
  describe("Focus and read-only", () => {
    test("a field, a button and a checkbox report when they take and lose the focus", async () => {
      await mount("focus");
      await userEvent.tab();
      await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveFocus();
      await userEvent.tab();
      await userEvent.tab();
      await expect.element(page.getByRole("button", { name: "Continue" })).toHaveFocus();
      await userEvent.tab();
      await expect
        .element(page.getByText("name focus, name blur, button focus, button blur, checkbox focus"))
        .toBeVisible();
    });

    test("a read-only field takes the focus and keeps its text", async () => {
      await mount("focus");
      const reference = page.getByRole("textbox", { name: "Reference" });
      await expect.element(reference).toHaveAttribute("readonly");
      await reference.click();
      await expect.element(reference).toHaveFocus();
      await userEvent.keyboard("123");
      await expect.element(reference).toHaveValue("XDS-7");
    });
  });
}
