import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
export function describePinInput(mount: Mount) {
  describe("PinInput", () => {
    test("autofill distributes a whole code and preserves leading zeroes", async () => {
      await mount("pin-input");
      const first = page.getByRole("textbox", { name: "Digit 1 of 4" });
      await expect.element(first).toHaveAttribute("autocomplete", "one-time-code");
      await first.fill("0123");
      await expect.element(first).toHaveValue("0");
      await expect.element(page.getByRole("textbox", { name: "Digit 4 of 4" })).toHaveValue("3");
      await expect
        .element(page.getByRole("status", { name: "Complete code" }))
        .toHaveTextContent("0123");
      expect(new FormData(document.getElementById("pin-form") as HTMLFormElement).get("code")).toBe(
        "0123",
      );
    });
    test("editing a middle cell preserves the later cells and rejects letters", async () => {
      await mount("pin-input");
      await page.getByRole("textbox", { name: "Digit 1 of 4" }).fill("0123");
      const second = page.getByRole("textbox", { name: "Digit 2 of 4" });
      await second.click();
      await userEvent.keyboard("{Backspace}");
      await expect.element(second).toHaveValue("");
      await expect.element(page.getByRole("textbox", { name: "Digit 3 of 4" })).toHaveValue("2");
      await second.fill("A");
      await expect.element(second).toHaveValue("");
      await expect
        .element(page.getByRole("status", { name: "Code value" }))
        .toHaveTextContent("023");
      await second.fill("9");
      await expect
        .element(page.getByRole("status", { name: "Code value" }))
        .toHaveTextContent("0923");
      const first = page.getByRole("textbox", { name: "Digit 1 of 4" });
      await first.fill("0A");
      await expect.element(first).toHaveValue("0");
      await first.fill("🙂");
      await expect.element(first).toHaveValue("0");
      await expect
        .element(page.getByRole("status", { name: "Code value" }))
        .toHaveTextContent("0923");
      // Form reset must not clear a controlled PinInput's visible or hidden inputs.
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(first).toHaveValue("0");
      await expect.element(page.getByRole("textbox", { name: "Digit 4 of 4" })).toHaveValue("3");
      expect(new FormData(document.getElementById("pin-form") as HTMLFormElement).get("code")).toBe(
        "0923",
      );
      // Deleting two middle cells keeps the trailing digit reachable and editable.
      await second.click();
      await userEvent.keyboard("{Backspace}");
      const third = page.getByRole("textbox", { name: "Digit 3 of 4" });
      await third.click();
      await userEvent.keyboard("{Backspace}");
      await expect.element(third).toHaveValue("3");
      await third.click();
      await expect.element(third).toHaveFocus();
    });
  });
}
