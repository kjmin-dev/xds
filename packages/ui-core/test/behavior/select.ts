import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { COUNTRY_PLACEHOLDER } from "../scenarios/select.ts";
import {
  changesBehind,
  holdsFocus,
  isFocused,
  SEARCH_OVER,
  selectField,
  tab,
  wait,
} from "./helpers.ts";

export function describeSelect(mount: Mount) {
  describe("Select", () => {
    test("a press opens the list, and choosing an option shows it in the field", async () => {
      await mount("select");
      const plan = selectField("Plan");
      await expect.element(plan).toHaveTextContent("Team");
      await expect.element(plan).toHaveAttribute("aria-haspopup", "listbox");
      const field = plan.element();
      await plan.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.element(field).toHaveAttribute("aria-expanded", "true");
      // Named by its label alone, as the field shows it, and described by its help line.
      const team = list.getByRole("option", { name: "Team", exact: true });
      await expect.element(team).toHaveAttribute("aria-selected", "true");
      await expect.element(team).toHaveAccessibleDescription("Up to 20 people");
      await list.getByRole("option", { name: "Business", exact: true }).click();
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(plan).toHaveTextContent("Business");
      await expect.element(plan).toHaveFocus();
    });

    test("the keyboard opens the list, typing jumps to an option and Enter chooses it", async () => {
      await mount("select");
      const country = selectField("Country");
      await expect.element(country).toHaveTextContent(COUNTRY_PLACEHOLDER);
      await tab();
      await tab();
      await expect.element(country).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.poll(() => holdsFocus(list)).toBe(true);
      await userEvent.keyboard("j");
      await expect.poll(() => isFocused(page.getByRole("option", { name: "Japan" }))).toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(country).toHaveTextContent("Japan");
    });

    test("Space chooses what typing found once the search is over", async () => {
      await mount("select");
      const country = selectField("Country");
      await country.click();
      await expect.poll(() => holdsFocus(page.getByRole("listbox"))).toBe(true);
      await userEvent.keyboard("j");
      await expect.poll(() => isFocused(page.getByRole("option", { name: "Japan" }))).toBe(true);
      await wait(SEARCH_OVER);
      await userEvent.keyboard(" ");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(country).toHaveTextContent("Japan");
      // On the closed field too it opens the list, and is not searched for.
      await userEvent.keyboard("k");
      await expect.element(country).toHaveTextContent("Korea");
      await wait(SEARCH_OVER);
      await userEvent.keyboard(" ");
      await expect.element(page.getByRole("listbox")).toBeVisible();
    });

    test("with multiple, each choice adds or takes away an option, and the list stays", async () => {
      await mount("select");
      const days = selectField("Reminder days");
      await expect.element(days).toHaveTextContent("Monday, Thursday");
      await days.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toHaveAttribute("aria-multiselectable", "true");
      await list.getByRole("option", { name: "Tuesday" }).click();
      await expect.element(list).toBeVisible();
      await expect
        .element(list.getByRole("option", { name: "Tuesday" }))
        .toHaveAttribute("aria-selected", "true");
      // In the options' order, whatever order they were chosen in.
      await expect.element(page.getByText("Days: mon tue thu")).toBeVisible();
      await list.getByRole("option", { name: "Monday" }).click();
      await expect
        .element(list.getByRole("option", { name: "Monday" }))
        .toHaveAttribute("aria-selected", "false");
      await expect.element(page.getByText("Days: tue thu")).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(days).toHaveTextContent("Tuesday, Thursday");
      await expect.element(days).toHaveFocus();
    });

    test("with multiple, Enter chooses the option in focus and keeps the list", async () => {
      await mount("select");
      const days = selectField("Reminder days");
      await days.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.poll(() => holdsFocus(list)).toBe(true);
      await userEvent.keyboard("w");
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: "Wednesday" })))
        .toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Days: mon wed thu")).toBeVisible();
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Days: mon thu")).toBeVisible();
    });

    test("moving the highlight changes nothing on the page behind the list", async () => {
      await mount("select");
      const country = selectField("Country");
      await country.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      // Once the page behind the list is hidden, a frame after it opens.
      await wait(100);
      const changes = await changesBehind(list.element(), async () => {
        for (const name of ["Canada", "France", "Germany"]) {
          await userEvent.keyboard("{ArrowDown}");
          await expect.poll(() => isFocused(list.getByRole("option", { name }))).toBe(true);
        }
      });
      expect(changes).toEqual([]);
    });

    test("the pointer moves the highlight from option to option, and a press chooses", async () => {
      await mount("select");
      const country = selectField("Country");
      await country.click();
      const list = page.getByRole("listbox");
      const option = (name: string) => list.getByRole("option", { name });
      // Each option is drawn again only when it changes, so each handler here comes from an
      // earlier draw than the last: it must still do what a new one would.
      for (const name of ["Canada", "France", "Canada", "Korea"]) {
        await option(name).hover();
        await expect.element(option(name)).toHaveAttribute("data-highlighted");
      }
      await expect.element(option("Canada")).not.toHaveAttribute("data-highlighted");
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(() => isFocused(option("Japan"))).toBe(true);
      await option("France").click();
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(country).toHaveTextContent("France");
    });

    test("Escape closes the list without choosing", async () => {
      await mount("select");
      const plan = selectField("Plan");
      await plan.click();
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(plan).toHaveTextContent("Team");
      await expect.element(plan).toHaveFocus();
    });
  });
}
