import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";

export function describeFocusAndReadOnly(mount: Mount) {
  describe("Focus and read-only", () => {
    test("a field, a button and a checkbox report when they take and lose the focus", async () => {
      await mount("focus");
      await tab();
      await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveFocus();
      await tab();
      await tab();
      await expect.element(page.getByRole("button", { name: "Continue" })).toHaveFocus();
      await tab();
      await expect
        .element(page.getByText("name focus, name blur, button focus, button blur, checkbox focus"))
        .toBeVisible();
    });

    // behavior: TextField.keepsReadOnlyText
    // behavior: SearchField.keepsReadOnlyText
    test("a read-only field takes the focus and keeps its text", async () => {
      await mount("focus");
      const reference = page.getByRole("textbox", { name: "Reference" });
      await expect.element(reference).toHaveAttribute("readonly");
      await reference.click();
      await expect.element(reference).toHaveFocus();
      await userEvent.keyboard("123");
      await expect.element(reference).toHaveValue("XDS-7");
      // A query has nothing to empty it with either.
      const query = page.getByRole("searchbox", { name: "Query" });
      await expect.element(query).toHaveAttribute("readonly");
      await expect.element(page.getByRole("button", { name: "Clear" })).not.toBeInTheDocument();
      // The text can still be selected, to be copied.
      const field = reference.element() as HTMLInputElement;
      field.select();
      expect(field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0)).toBe("XDS-7");
    });
  });
}
