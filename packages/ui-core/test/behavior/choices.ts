import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { fromTheApp, isFocused } from "./helpers.ts";

const names = () =>
  page
    .getByRole("option")
    .elements()
    .map((option) => option.textContent?.trim());

/** The field of the Select "Place", named by its choice and then its label. */
const placeField = () => page.getByRole("button", { name: /^(?!Clear).* Place$/ });

/** What a list that waits for its options says. */
const waiting = () => page.getByText("Loading", { exact: true });

/** The options of each group, by its name. */
const groups = (list: Locator) =>
  Object.fromEntries(
    list
      .getByRole("group")
      .elements()
      .map((group) => [
        document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent?.trim(),
        [...group.querySelectorAll('[role="option"]')].map((option) => option.textContent?.trim()),
      ]),
  );

export function describeChoices(mount: Mount) {
  describe("Choices", () => {
    // behavior: Select.groupsOptions
    test("a Select lists the options of a group together, under its name", async () => {
      await mount("choices");
      await placeField().click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      expect(names()).toEqual(["Anywhere", "Seoul", "Osaka", "Busan", "Berlin"]);
      expect(groups(list)).toEqual({ Asia: ["Seoul", "Osaka", "Busan"], Europe: ["Berlin"] });
    });

    // behavior: Select.skipsDisabledOptions
    test("a disabled option of a Select is passed over by the keys, and not chosen by a press", async () => {
      await mount("choices");
      const place = placeField();
      await place.click();
      const osaka = page.getByRole("option", { name: "Osaka" });
      await expect.element(osaka).toHaveAttribute("aria-disabled", "true");
      await osaka.click({ force: true });
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await expect
        .element(page.getByRole("option", { name: "Seoul" }))
        .toHaveAttribute("aria-selected", "true");
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => isFocused(page.getByRole("option", { name: "Busan" }))).toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(place).toHaveTextContent("Busan");
    });

    // behavior: Combobox.groupsOptions
    test("a Combobox keeps the groups as typing narrows them", async () => {
      await mount("choices");
      const office = page.getByRole("combobox", { name: "Office" });
      await office.fill("b");
      const list = page.getByRole("listbox");
      await expect.poll(names).toEqual(["Berlin", "Busan"]);
      expect(groups(list)).toEqual({ Europe: ["Berlin"], Asia: ["Busan"] });
    });

    // behavior: Combobox.skipsDisabledOptions
    test("typing the name of a disabled option highlights the next one instead", async () => {
      await mount("choices");
      const office = page.getByRole("combobox", { name: "Office" });
      await office.fill("osa");
      const osaka = page.getByRole("option", { name: "Osaka" });
      await expect.element(osaka).toHaveAttribute("aria-disabled", "true");
      await userEvent.keyboard("{Enter}");
      await office.fill("a");
      await expect.poll(names).toEqual(["Anywhere", "Osaka", "Busan"]);
      await userEvent.keyboard("{ArrowDown}{Enter}");
      await expect.element(office).toHaveValue("Busan");
    });

    // behavior: RadioGroup.skipsDisabledOptions
    test("a disabled radio is passed over by the arrow keys", async () => {
      await mount("choices");
      const radio = (name: string) => page.getByRole("radio", { name });
      await expect.element(radio("Osaka")).toBeDisabled();
      await expect.element(radio("Berlin")).toBeEnabled();
      (radio("Berlin").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(radio("Busan")).toBeChecked();
    });

    // behavior: Select.clears
    // behavior: DatePicker.clears
    // behavior: DateRangePicker.clears
    // behavior: TimePicker.clears
    test("the control in a field takes the choice away, goes with it, and leaves the focus in the field", async () => {
      await mount("choices");
      for (const [label, empty] of [
        ["Place", "Choose a place"],
        ["Places", "Choose places"],
        ["Day", "No day"],
        ["Stay", "No stay"],
        ["Time", "No time"],
      ] as const) {
        const clear = page.getByRole("button", { name: `Clear ${label}`, exact: true });
        await clear.click();
        await expect.element(clear).not.toBeInTheDocument();
        const field = page.getByRole("button", { name: `${empty} ${label}`, exact: true });
        await expect.element(field).toHaveFocus();
        // Only the choice goes: the field did not open.
        await expect.element(field).toHaveAttribute("aria-expanded", "false");
      }
      await expect
        .element(page.getByRole("button", { name: "Clear Locked" }))
        .not.toBeInTheDocument();
    });

    // behavior: Combobox.clears
    test("a Combobox that is cleared submits nothing chosen, and lists every option again", async () => {
      await mount("choices");
      const office = page.getByRole("combobox", { name: "Office" });
      await page.getByRole("button", { name: "Clear Office" }).click();
      await expect.element(office).toHaveValue("");
      await expect.element(office).toHaveFocus();
      expect(document.querySelector<HTMLInputElement>('input[name="office"]')?.value).toBe("");
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(names).toHaveLength(5);
    });

    // behavior: Combobox.leavesTheSearchToTheApp
    test("a Combobox whose app searches lists its answer, says that it waits, and keeps the choice", async () => {
      await mount("choices");
      const owner = page.getByRole("combobox", { name: "Owner" });
      await owner.fill("ad");
      const list = page.getByRole("listbox", { name: "Owner", includeHidden: true });
      await expect.element(waiting()).toBeVisible();
      await expect.element(list).toHaveAttribute("aria-busy", "true");
      fromTheApp("Answer");
      await expect.poll(names).toEqual(["Ada Lovelace", "Adele Goldberg"]);
      await expect.element(waiting()).not.toBeInTheDocument();
      // The first is highlighted, as when the list searches by itself.
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: "Ada Lovelace" })))
        .toBe(true);
      await userEvent.keyboard("{Enter}");
      // Closed, nothing is typed: the app lists one other person, and the field keeps its name.
      await expect.element(owner).toHaveValue("Ada Lovelace");
      await expect
        .element(page.getByLabelText("Typed", { exact: true }))
        .toHaveTextContent("[ad][]");
      await owner.click();
      await expect.poll(names).toEqual(["Alan Turing"]);
      await userEvent.keyboard("{Escape}{Tab}");
      await expect.element(owner).toHaveValue("Ada Lovelace");
    });

    test("the chosen options of a Combobox whose app searches stay as its answers change", async () => {
      await mount("choices");
      const team = page.getByRole("combobox", { name: "Team" });
      for (const [typed, name] of [
        ["gr", "Grace Hopper"],
        ["ada", "Ada Lovelace"],
      ] as const) {
        await team.fill(typed);
        await page.getByRole("option", { name }).click();
      }
      await expect
        .element(page.getByLabelText("Team chosen", { exact: true }))
        .toHaveTextContent("grace,ada");
      await expect.element(page.getByRole("button", { name: /Grace Hopper/ })).toBeVisible();
      await expect.element(page.getByRole("button", { name: /Ada Lovelace/ })).toBeVisible();
    });

    // behavior: CommandPalette.leavesTheSearchToTheApp
    test("a CommandPalette whose app searches lists its answer, and says that it waits", async () => {
      await mount("choices");
      await page.getByRole("button", { name: "Find", exact: true }).click();
      const field = page.getByRole("combobox", { name: "Find a person" });
      await expect.poll(names).toEqual(["Alan Turing"]);
      await field.fill("gr");
      await expect.element(waiting()).toBeVisible();
      fromTheApp("Tell who");
      await expect.poll(names).toEqual(["Grace Hopper"]);
      // Its field is empty as it opens again, and the app hears of it.
      await userEvent.keyboard("{Escape}");
      await expect.element(field).not.toBeInTheDocument();
      fromTheApp("Find");
      await expect
        .element(page.getByLabelText("Sought", { exact: true }))
        .toHaveTextContent("[gr][]");
      await expect.element(field).toHaveValue("");
    });
  });
}
