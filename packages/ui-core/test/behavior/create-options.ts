import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { fromTheApp, isFocused } from "./helpers.ts";

const names = () =>
  page
    .getByRole("option")
    .elements()
    .map((option) => option.textContent?.trim());

const field = (name: string) => page.getByRole("combobox", { name, exact: true });
const made = () => page.getByLabelText("Made", { exact: true });

export function describeCreateOptions(mount: Mount) {
  describe("Creating an option", () => {
    // behavior: Combobox.createsOption
    test("a row after the matches makes an option of what was typed, and the list closes", async () => {
      await mount("create-options");
      const label = field("Label");
      await label.fill("  bu ");
      // The matches come first, and the first of them is the one Enter chooses.
      await expect.poll(names).toEqual(["Bug", "Bugle", 'Create "bu"']);
      await expect.poll(() => isFocused(page.getByRole("option", { name: "Bug" }))).toBe(true);
      // In no group, after those of one.
      const row = page.getByRole("option", { name: 'Create "bu"' });
      expect(row.element().closest('[role="group"]')).toBeNull();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(row).toHaveAttribute("data-highlighted");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      // As it was typed, without the spaces around it.
      await expect.element(made()).toHaveTextContent("[bu]");
      // The app chose what it made, and the field says so.
      await expect.element(label).toHaveValue("bu");
      await label.click();
      await expect.poll(names).toEqual(["Bug", "Bugle", "Café", "bu"]);
    });

    test("no row offers what is the label of an option already, in other letters", async () => {
      await mount("create-options");
      const label = field("Label");
      for (const typed of ["bug", " CAFE", "café "]) {
        await label.fill(typed);
        await expect.poll(() => names().length).toBeGreaterThan(0);
        expect(names().filter((name) => name?.startsWith("Create"))).toEqual([]);
      }
      // Nothing typed is nothing to make an option of.
      await label.fill(" ");
      await expect.poll(names).toEqual(["Bug", "Bugle", "Café"]);
    });

    test("with nothing else to choose it is highlighted, and a press chooses it", async () => {
      await mount("create-options");
      const label = field("Label");
      await label.fill("Chore");
      await expect.poll(names).toEqual(['Create "Chore"']);
      const row = page.getByRole("option", { name: 'Create "Chore"' });
      await expect.poll(() => isFocused(row)).toBe(true);
      await expect.element(page.getByText("No matches")).not.toBeInTheDocument();
      await row.click();
      await expect.element(made()).toHaveTextContent("[Chore]");
      await expect.element(label).toHaveValue("Chore");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    });

    test("with several to choose the list stays, ready for the next", async () => {
      await mount("create-options");
      const topics = field("Topics");
      await topics.fill("Go");
      await expect.poll(names).toEqual(['Create "Go"']);
      await userEvent.keyboard("{Enter}");
      await expect.element(made()).toHaveTextContent("[Go]");
      await expect
        .element(page.getByLabelText("Topics chosen", { exact: true }))
        .toHaveTextContent("rust,go");
      await expect.element(page.getByRole("button", { name: "Remove Go" })).toBeVisible();
      await expect.element(topics).toHaveValue("");
      await expect.poll(names).toEqual(["Rust", "Swift", "Go"]);
      await userEvent.keyboard("zig{Enter}");
      await expect.element(made()).toHaveTextContent("[Go][zig]");
    });

    test("it is there while the app searches, and not while the options are on their way", async () => {
      await mount("create-options");
      const person = field("Person");
      await person.fill("Grace");
      await expect.poll(names).toEqual(["Ada", 'Create "Grace"']);
      fromTheApp("Wait");
      await expect.poll(names).toEqual(["Ada"]);
      fromTheApp("Wait");
      await expect.poll(names).toEqual(["Ada", 'Create "Grace"']);
      await page.getByRole("option", { name: 'Create "Grace"' }).click();
      await expect.element(made()).toHaveTextContent("[Grace]");
      // Nothing was chosen, as the app made nothing of it, and the field has what it had.
      await expect.element(person).toHaveValue("Ada");
      await person.fill("Alan");
      await userEvent.keyboard("{ArrowDown}{Enter}");
      await expect.element(made()).toHaveTextContent("[Grace][Alan]");
      await expect.element(person).toHaveValue("Ada");
    });
  });
}
