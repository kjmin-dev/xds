import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { isFocused, tab } from "./helpers.ts";

export function describeCombobox(mount: Mount) {
  describe("Combobox", () => {
    const options = () =>
      page
        .getByRole("option")
        .elements()
        .map((option) => option.textContent?.trim());

    test("the pointer moves the highlight from option to option, and a press chooses", async () => {
      await mount("combobox");
      const city = page.getByRole("combobox", { name: "City" });
      await city.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      const [first, second, third] = options();
      if (first === undefined || second === undefined || third === undefined)
        throw new Error("the list has fewer than three options");
      const option = (name: string) => list.getByRole("option", { name, exact: true });
      // Each option is drawn again only when it changes, so each handler here comes from an
      // earlier draw than the last: it must still do what a new one would.
      for (const name of [first, second, first, third]) {
        await option(name).hover();
        await expect.element(option(name)).toHaveAttribute("data-highlighted");
      }
      await expect.element(option(first)).not.toHaveAttribute("data-highlighted");
      await option(second).click();
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(city).toHaveValue(second);
    });

    test("typing narrows the list, those that start with it first, and Enter chooses the first", async () => {
      await mount("combobox");
      const city = page.getByRole("combobox", { name: "City" });
      await expect.element(city).toHaveValue("Lisbon");
      await city.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.element(city).toHaveAttribute("aria-expanded", "true");
      // Every option until something is typed, the chosen one selected.
      expect(options()).toHaveLength(8);
      await expect
        .element(list.getByRole("option", { name: "Lisbon" }))
        .toHaveAttribute("aria-selected", "true");
      await city.fill("sa");
      // Without the accent typed, and those that only hold it after the one that starts with it.
      await expect.poll(options).toEqual(["São Paulo", "Busan", "Osaka"]);
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: "São Paulo" })))
        .toBe(true);
      await expect.element(city).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(city).toHaveValue("São Paulo");
      await expect.element(page.getByText("City: sao-paulo")).toBeVisible();
      // The list opens on every option again.
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(list).toBeVisible();
      expect(options()).toHaveLength(8);
    });

    test("the arrow keys move the highlight while the focus stays in the field", async () => {
      await mount("combobox");
      const city = page.getByRole("combobox", { name: "City" });
      await city.fill("s");
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: "São Paulo" })))
        .toBe(true);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => isFocused(page.getByRole("option", { name: "Seoul" }))).toBe(true);
      await expect.element(city).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("City: seoul")).toBeVisible();
      await expect.element(city).toHaveValue("Seoul");
    });

    test("when nothing matches the list says so, and leaving the field puts back the choice", async () => {
      await mount("combobox");
      const city = page.getByRole("combobox", { name: "City" });
      await city.fill("tokyo");
      const emptyStatus = page.getByRole("status").filter({ hasText: "No matches" });
      await expect.element(emptyStatus).toBeVisible();
      await expect.element(emptyStatus).toHaveAttribute("aria-live", "polite");
      await expect.element(emptyStatus).toHaveAttribute("aria-atomic", "true");
      // aria-controls IDREFs must stay valid even when the filtered list is empty.
      const controls = (city.element().getAttribute("aria-controls") ?? "")
        .split(/\s+/)
        .filter(Boolean);
      expect(controls.length).toBeGreaterThan(0);
      for (const controlId of controls) {
        expect(document.getElementById(controlId)).not.toBeNull();
      }
      expect(options()).toHaveLength(0);
      // Leaving while the list is open, and after Escape has closed it.
      await tab();
      await expect.element(city).toHaveValue("Lisbon");
      await city.fill("tokyo");
      await userEvent.keyboard("{Escape}");
      await tab();
      await expect.element(city).toHaveValue("Lisbon");
      await expect.element(page.getByText("City: lisbon")).toBeVisible();
    });

    test("a press on an option chooses it, and one that keeps its own goes back with its form", async () => {
      await mount("combobox");
      const home = page.getByRole("combobox", { name: "Home city" });
      await expect.element(home).toHaveValue("Seoul");
      await home.click();
      await page.getByRole("option", { name: "Busan" }).click();
      await expect.element(home).toHaveValue("Busan");
      // A form submits the option's value, not its label.
      const form = home.element().closest("form") as HTMLFormElement;
      expect(new FormData(form).get("home")).toBe("busan");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(home).toHaveValue("Seoul");
      expect(new FormData(form).get("home")).toBe("seoul");
    });

    test("multiple mode shows removable tags, keeps the list open when toggling, and removes tags on button press or Backspace", async () => {
      await mount("combobox");
      const offices = page.getByRole("combobox", { name: "Offices" });
      await expect.element(page.getByRole("button", { name: "Remove Lisbon" })).toBeVisible();

      await offices.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.element(list).toHaveAttribute("aria-multiselectable", "true");

      await list.getByRole("option", { name: "Berlin" }).click();
      // List stays open for further picks, values reported in options order.
      await expect.element(list).toBeVisible();
      await expect
        .element(page.getByRole("status", { name: "Selected offices" }))
        .toHaveTextContent("berlin,lisbon");

      await userEvent.keyboard("{Escape}");
      await page.getByRole("button", { name: "Remove Berlin" }).click();
      await expect.element(offices).toHaveFocus();
      await expect
        .element(page.getByRole("status", { name: "Selected offices" }))
        .toHaveTextContent("lisbon");

      // Backspace in an empty input removes the last tag.
      await userEvent.keyboard("{Backspace}");
      await expect
        .element(page.getByRole("status", { name: "Selected offices" }))
        .toHaveTextContent("");
    });
  });
}
