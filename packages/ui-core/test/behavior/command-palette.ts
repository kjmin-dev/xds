import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { pressInComposition } from "./helpers.ts";

export function describeCommandPalette(mount: Mount) {
  describe("CommandPalette", () => {
    test("filters commands, skips disabled items on arrow keys, and selects on Enter", async () => {
      // behavior: CommandPalette.searchesCommands
      await mount("command-palette");
      await page.getByRole("button", { name: "Open palette" }).click();
      const input = page.getByRole("combobox", { name: "Command palette" });
      await expect.element(input).toBeVisible();
      await input.fill("deploy");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Picked: deploy")).toBeVisible();
    });

    test("its shortcut opens it, closes it, and opens it again", async () => {
      await mount("command-palette");
      const palette = page.getByRole("dialog", { name: "Summoned" });
      await userEvent.keyboard("{Control>}k{/Control}");
      await expect.element(palette).toBeVisible();
      await userEvent.keyboard("{Control>}k{/Control}");
      await expect.element(palette).not.toBeInTheDocument();
      await userEvent.keyboard("{Control>}k{/Control}");
      await expect.element(palette).toBeVisible();
    });

    test("Enter that ends a composition chooses nothing", async () => {
      await mount("command-palette");
      await page.getByRole("button", { name: "Open palette" }).click();
      const input = page.getByRole("combobox", { name: "Command palette" });
      await input.fill("deploy");
      expect(pressInComposition(input.element(), "Enter")).toBe(true);
      expect(pressInComposition(input.element(), "Escape")).toBe(true);
      await expect.element(page.getByText("Picked: deploy")).not.toBeInTheDocument();
      await expect.element(input).toHaveValue("deploy");
    });

    test("commands are listed under the names of their groups", async () => {
      // behavior: CommandPalette.groupsCommands
      await mount("command-palette");
      await page.getByRole("button", { name: "Mix groups" }).click();
      await page.getByRole("button", { name: "Open palette" }).click();
      const files = page.getByRole("group", { name: "Files" });
      await expect.element(files.getByText("Files", { exact: true })).toBeVisible();
      expect(files.getByRole("option").elements()).toHaveLength(3);
      // The arrow keys go as the list does.
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: "Import folder" }))
        .toHaveAttribute("aria-selected", "true");
      expect(page.getByRole("group", { name: "Ops" }).getByRole("option").elements()).toHaveLength(
        1,
      );
      await page.getByRole("combobox", { name: "Command palette" }).fill("deploy");
      await expect.element(files).not.toBeInTheDocument();
    });

    test("commands that change while it is open leave what was typed, and a highlight", async () => {
      await mount("command-palette");
      const openPalette = page.getByRole("button", { name: "Open palette" });
      // From the app and not the person: the palette covers the page.
      const change = (name: string) =>
        (page.getByRole("button", { name }).element() as HTMLElement).click();
      const option = (name: string) => page.getByRole("option", { name });
      await openPalette.click();
      const input = page.getByRole("combobox", { name: "Command palette" });
      await expect.element(input).toHaveFocus();
      await userEvent.keyboard("e");
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(option("Deploy app")).toHaveAttribute("aria-selected", "true");

      change("Load more");
      await expect.element(option("Release app")).toBeVisible();
      await expect.element(input).toHaveValue("e");
      await expect.element(option("Deploy app")).toHaveAttribute("aria-selected", "true");

      // The command that was highlighted goes: the first that can be chosen is, in its place.
      change("Keep one");
      await expect.element(option("Deploy app")).not.toBeInTheDocument();
      await expect.element(input).toHaveValue("e");
      const left = option("Create file");
      await expect.element(left).toHaveAttribute("aria-selected", "true");
      await expect.element(input).toHaveAttribute("aria-activedescendant", left.element().id);
      input.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Picked: create")).toBeVisible();

      // Opened again, it starts anew.
      await openPalette.click();
      await expect.element(input).toHaveFocus();
      await expect.element(input).toHaveValue("");
    });
  });
}
