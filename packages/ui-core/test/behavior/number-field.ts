import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
export function describeNumberField(mount: Mount) {
  describe("NumberField", () => {
    test("decimal stepping avoids floating tails and commit clamps to bounds", async () => {
      await mount("number-field");
      const input = page.getByRole("spinbutton", { name: "Quantity", exact: true });
      await input.click();
      await userEvent.keyboard("{ArrowUp}{ArrowUp}");
      await expect.element(input).toHaveValue("0.3");
      // The caret goes to the end in the frame after a step. In that frame it would take away the
      // selection by which `fill` replaces the text, and the 8 would come after it.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      await input.fill("8");
      await userEvent.keyboard("{Enter}");
      await expect.element(input).toHaveValue("3");
      await expect
        .element(page.getByRole("status", { name: "Committed", exact: true }))
        .toHaveTextContent("3");
    });
    test("empty is null and incomplete editing text survives until commit", async () => {
      await mount("number-field");
      const input = page.getByRole("spinbutton", { name: "Quantity", exact: true });
      await input.fill("");
      await expect
        .element(page.getByRole("status", { name: "Numeric value" }))
        .toHaveTextContent("null");
      await input.fill("-");
      await expect.element(input).toHaveValue("-");
      await input.fill("1.");
      await expect.element(input).toHaveValue("1.");
      await userEvent.keyboard("{Enter}");
      await expect.element(input).toHaveValue("1");
    });
    test("localized numbers step and form reset restores only uncontrolled defaults", async () => {
      await mount("number-field");
      const controlled = page.getByRole("spinbutton", { name: "Quantity", exact: true });
      expect(controlled.element().getAttribute("aria-roledescription")).toBeNull();
      await controlled.click();
      await userEvent.keyboard("{ArrowUp}{ArrowUp}");
      await expect.element(controlled).toHaveValue("0.3");
      const german = page.getByRole("spinbutton", { name: "German quantity" });
      await german.click();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(german).toHaveValue("1,6");
      const own = page.getByRole("spinbutton", { name: "Own quantity" });
      await own.fill("4");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(own).toHaveValue("2");
      await expect
        .element(page.getByRole("status", { name: "Numeric value" }))
        .toHaveTextContent("0.3");
      await expect.element(controlled).toHaveValue("0.3");
      expect(
        new FormData(document.getElementById("number-form") as HTMLFormElement).get("quantity"),
      ).toBe("0.3");
      const fixed = page.getByRole("spinbutton", { name: "Fixed quantity" });
      await fixed.click();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(fixed).toHaveValue("5");
    });
  });
}
