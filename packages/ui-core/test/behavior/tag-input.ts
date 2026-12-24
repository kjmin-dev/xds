import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { pressInComposition, wait } from "./helpers.ts";

export function describeTagInput(mount: Mount) {
  describe("TagInput", () => {
    test("adds tags on Enter and removes the last tag on Backspace", async () => {
      await mount("tag-input");
      const input = page.getByRole("combobox", { name: "Tags" });
      await expect.element(page.getByText("Count: 1")).toBeVisible();
      await input.fill("delta");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Count: 2")).toBeVisible();
      await userEvent.keyboard("{Backspace}");
      await expect.element(page.getByText("Count: 1")).toBeVisible();
    });

    test("typed text becomes a tag once, up to the limit", async () => {
      // behavior: TagInput.addsTyped
      await mount("tag-input");
      // Without suggestions it is a plain text field.
      const owners = page.getByRole("textbox", { name: "Owners" });
      await owners.fill("ada");
      await userEvent.keyboard("{Enter}");
      await expect.element(owners).toHaveValue("ada");
      expect(page.getByRole("button", { name: "Ada" }).elements()).toHaveLength(1);
      await owners.fill(" Grace ");
      await userEvent.keyboard(",");
      await expect.element(page.getByRole("button", { name: "Grace" })).toBeVisible();
      await expect.element(owners).toHaveValue("");
      await expect.element(owners).toBeDisabled();
      await page.getByRole("button", { name: "Grace" }).click();
      await expect.element(owners).toBeEnabled();
    });

    test("Enter that ends a composition adds nothing", async () => {
      await mount("tag-input");
      const input = page.getByRole("combobox", { name: "Tags" });
      await input.fill("한국어");
      expect(pressInComposition(input.element(), "Enter")).toBe(true);
      await expect.element(input).toHaveValue("한국어");
      await expect.element(page.getByText("Count: 1")).toBeVisible();
    });

    test("Escape closes the suggestions first, and then the dialog around the field", async () => {
      await mount("tag-input");
      await page.getByRole("button", { name: "Open dialog" }).click();
      const dialog = page.getByRole("dialog", { name: "Topics" });
      const input = dialog.getByRole("combobox", { name: "In a dialog" });
      const list = dialog.getByRole("listbox", { name: "In a dialog" });
      await input.click();
      await expect.element(list).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(list).not.toBeInTheDocument();
      // A dialog that closes is still seen for a moment.
      await wait(300);
      await expect.element(dialog).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
    });

    test("suggestions follow the text, and the keys reach them from the field", async () => {
      // behavior: TagInput.suggests
      await mount("tag-input");
      const input = page.getByRole("combobox", { name: "Tags" });
      const list = page.getByRole("listbox", { name: "Tags" });
      const option = (name: string) => list.getByRole("option", { name });
      await expect.element(input).toHaveAttribute("aria-expanded", "false");
      await input.click();
      await expect.element(input).toHaveAttribute("aria-expanded", "true");
      expect(list.getByRole("option").elements()).toHaveLength(2);
      await input.fill("GAM");
      expect(list.getByRole("option").elements()).toHaveLength(1);
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(option("gamma")).toHaveAttribute("aria-selected", "true");
      await expect
        .element(input)
        .toHaveAttribute("aria-activedescendant", option("gamma").element().id);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Count: 2")).toBeVisible();
      await expect.element(input).toHaveValue("");
      await expect.element(input).toHaveFocus();
      // What was chosen is not offered again.
      expect(list.getByRole("option").elements()).toHaveLength(1);
      await userEvent.keyboard("{Escape}");
      await expect.element(list).not.toBeInTheDocument();
      await userEvent.keyboard("{ArrowUp}");
      await option("beta").click();
      await expect.element(page.getByText("Count: 3")).toBeVisible();
      await expect.element(input).toHaveFocus();
      await expect.element(list).not.toBeInTheDocument();
    });
  });
}
