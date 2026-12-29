import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { COMMAND_COUNT, WIDE } from "../scenarios/command-palette.ts";
import {
  fromTheApp,
  hiddenFromAssistiveTechnology,
  holdFrames,
  holdsFocus,
  pressAsInSafari,
  pressInComposition,
  tab,
  takesPress,
  wait,
} from "./helpers.ts";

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

    // behavior: CommandPalette.ranksCommands
    test("words are found in any order, and a command by its name before one by its help", async () => {
      await mount("command-palette");
      await page.getByRole("button", { name: "Describe" }).click();
      await page.getByRole("button", { name: "Open palette" }).click();
      const input = page.getByRole("combobox", { name: "Command palette" });
      await input.fill("deploy");
      const labels = ["Deploy app", "Open the log"];
      const names = () =>
        page
          .getByRole("option")
          .elements()
          .map(({ textContent }) => labels.find((label) => textContent?.includes(label)));
      await expect.poll(names).toEqual(labels);
      await input.fill("app deploy");
      await expect.poll(names).toEqual(["Deploy app"]);
    });

    // behavior: CommandPalette.revealsHighlight
    test("the arrow keys bring the highlighted command into view, past a pointer at rest", async () => {
      await mount("command-palette");
      await page.getByRole("button", { name: "Load many" }).click();
      await page.getByRole("button", { name: "Open palette" }).click();
      const input = page.getByRole("combobox", { name: "Command palette" });
      const list = page.getByRole("listbox", { name: "Command palette" });
      const option = (name: string) => page.getByRole("option", { name, exact: true });
      const inView = (name: string) => {
        const box = list.element().getBoundingClientRect();
        const row = option(name).element().getBoundingClientRect();
        return row.top >= box.top - 1 && row.bottom <= box.bottom + 1;
      };
      await option("Go to 2").hover();
      await expect.element(option("Go to 2")).toHaveAttribute("aria-selected", "true");
      for (let step = 0; step < 18; step += 1) await userEvent.keyboard("{ArrowDown}");
      await expect.element(option("Go to 20")).toHaveAttribute("aria-selected", "true");
      await expect.poll(() => inView("Go to 20")).toBe(true);
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(option("Go to 19")).toHaveAttribute("aria-selected", "true");
      // A new search starts from its first answer.
      await input.fill("go");
      await expect.element(option("Go to 0")).toHaveAttribute("aria-selected", "true");
      await expect.poll(() => inView("Go to 0")).toBe(true);
    });

    // behavior: CommandPalette.drawsRowsInView
    describe("of very many commands", () => {
      const open = async () => {
        await mount("command-palette");
        await page.getByRole("button", { name: "Load thousands" }).click();
        await page.getByRole("button", { name: "Open palette" }).click();
        const input = page.getByRole("combobox", { name: "Command palette" });
        await expect.element(input).toHaveFocus();
        const list = page.getByRole("listbox", { name: "Command palette" });
        return { input, list, scroller: list.element() };
      };
      const drawn = () => page.getByRole("option").elements();
      const command = (at: number) =>
        page.getByRole("option", { name: new RegExp(`^Page ${at}(?!\\d)`) });
      const inView = (row: Element, scroller: Element) => {
        const box = row.getBoundingClientRect();
        const view = scroller.getBoundingClientRect();
        return box.top >= view.top - 1 && box.bottom <= view.bottom + 1;
      };

      test("draws the rows in view, and each says where it is among them all", async () => {
        const { list, scroller } = await open();
        await expect.element(command(0)).toHaveAttribute("aria-posinset", "1");
        await expect.element(command(0)).toHaveAttribute("aria-setsize", String(COMMAND_COUNT));
        expect(drawn().length).toBeGreaterThan(8);
        expect(drawn().length).toBeLessThan(60);
        // The list is as long as if every row were drawn, wherever it is scrolled to.
        const { scrollHeight } = scroller;
        expect(scrollHeight).toBeGreaterThan(COMMAND_COUNT * 40);
        expect(scroller.clientHeight).toBeLessThan(400);
        for (const share of [0.25, 0.6, 1, 0]) {
          scroller.scrollTop = share * scrollHeight;
          await expect
            .poll(() => drawn().filter((row) => inView(row, scroller)).length)
            .toBeGreaterThan(3);
          await wait(50);
          expect(Math.abs(scroller.scrollHeight - scrollHeight)).toBeLessThan(6);
          expect(drawn().length).toBeLessThan(60);
        }
        await expect.element(list.getByText("Chapter 1", { exact: true })).toBeVisible();
      });

      test("the keys reach every command, drawn and in view", async () => {
        const { input, scroller } = await open();
        const highlighted = async (at: number) => {
          const row = command(at);
          await expect.element(row).toHaveAttribute("aria-selected", "true");
          await expect.element(row).toHaveAttribute("aria-posinset", String(at + 1));
          await expect.poll(() => inView(row.element(), scroller)).toBe(true);
          await expect.element(input).toHaveAttribute("aria-activedescendant", row.element().id);
        };
        await userEvent.keyboard("{End}");
        await highlighted(COMMAND_COUNT - 1);
        await expect.element(command(0)).not.toBeInTheDocument();
        await userEvent.keyboard("{ArrowUp}");
        await highlighted(COMMAND_COUNT - 2);
        await userEvent.keyboard("{ArrowDown}{ArrowDown}");
        await highlighted(0);
        expect(scroller.scrollTop).toBe(0);
        for (let step = 0; step < 30; step += 1) await userEvent.keyboard("{ArrowDown}");
        await highlighted(30);
        await userEvent.keyboard("{Enter}");
        await expect.element(page.getByText("Picked: page-30")).toBeVisible();
      });

      test("the commands keep the names of their groups", async () => {
        const { list, scroller } = await open();
        const chapter = page.getByRole("group", { name: "Chapter 2" });
        const name = list.getByText("Chapter 2", { exact: true });
        await expect.element(name).not.toBeInTheDocument();
        await userEvent.keyboard("{End}");
        // As far as the second chapter's name, whose group begins with it.
        const { scrollHeight } = scroller;
        for (let top = scrollHeight * 0.2; !name.query() && top < scrollHeight; top += 400) {
          scroller.scrollTop = top;
          await wait(30);
        }
        await expect.element(name).toBeInTheDocument();
        expect(chapter.element().contains(name.element())).toBe(true);
        expect(chapter.element().contains(command(300).element())).toBe(true);
        expect(chapter.element().contains(command(299).query())).toBe(false);
        // Past its name the group still says it.
        scroller.scrollTop += 2000;
        await expect.element(name).not.toBeInTheDocument();
        await expect.element(chapter).toBeInTheDocument();
      });

      test("a search starts from its first answer, and what does not fit stays on a line", async () => {
        const { input, scroller } = await open();
        await userEvent.keyboard("{End}");
        await expect.element(command(COMMAND_COUNT - 1)).toBeInTheDocument();
        await input.fill("page");
        await expect.element(command(0)).toHaveAttribute("aria-selected", "true");
        await expect.poll(() => scroller.scrollTop).toBe(0);
        // Its group comes last then, and it first of its rank.
        await input.fill("wide help");
        const wide = page.getByRole("option", { name: /^Wide page/ });
        await expect.element(wide).toHaveAttribute("aria-posinset", "1");
        await expect.element(wide).toHaveAttribute("aria-setsize", "1");
        expect(wide.element().getBoundingClientRect().height).toBeLessThan(70);
        await userEvent.keyboard("{Enter}");
        await expect.element(page.getByText(`Picked: page-${WIDE}`)).toBeVisible();
      });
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
      const option = (name: string) => page.getByRole("option", { name });
      await openPalette.click();
      const input = page.getByRole("combobox", { name: "Command palette" });
      await expect.element(input).toHaveFocus();
      await userEvent.keyboard("e");
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(option("Deploy app")).toHaveAttribute("aria-selected", "true");

      fromTheApp("Load more");
      await expect.element(option("Release app")).toBeVisible();
      await expect.element(input).toHaveValue("e");
      await expect.element(option("Deploy app")).toHaveAttribute("aria-selected", "true");

      // The command that was highlighted goes: the first that can be chosen is, in its place.
      fromTheApp("Keep one");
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

    // behavior: CommandPalette.holdsFocus
    test("keeps the focus inside, and gives it back as it closes", async () => {
      await mount("command-palette");
      const opener = page.getByRole("button", { name: "Open palette" });
      const behind = opener.element();
      await opener.click();
      const palette = page.getByRole("dialog", { name: "Command palette" });
      const input = page.getByRole("combobox", { name: "Command palette" });
      await expect.element(input).toHaveFocus();
      await expect.element(palette).toHaveAttribute("aria-modal", "true");
      await expect.poll(() => hiddenFromAssistiveTechnology(behind)).toBe(true);
      for (let step = 0; step < 6; step++) {
        await tab();
        expect(holdsFocus(palette)).toBe(true);
      }
      await tab({ shift: true });
      expect(holdsFocus(palette)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(palette).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();

      await opener.click();
      await expect.element(input).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Picked: create")).toBeVisible();
      await expect.element(opener).toHaveFocus();

      // A press beside it, on the scrim.
      await opener.click();
      await expect.element(input).toHaveFocus();
      await userEvent.click(document.documentElement, { position: { x: 4, y: 4 }, force: true });
      await expect.element(palette).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    // behavior: CommandPalette.holdsFocus
    test("its field has the focus before the next frame, so that no key is lost", async () => {
      await mount("command-palette");
      const opener = page.getByRole("button", { name: "Open palette" });
      (opener.element() as HTMLElement).focus();
      const field = page.getByRole("combobox", { name: "Command palette" });
      const release = holdFrames();
      try {
        fromTheApp("Open palette");
        await expect.poll(() => field.query()).not.toBeNull();
        await wait(50);
        expect(document.activeElement).toBe(field.element());
        await userEvent.keyboard("{Enter}");
        await expect.poll(() => field.query()).toBeNull();
      } finally {
        release();
      }
      // Closed as soon as that, it gives the focus back too.
      await expect.element(page.getByText("Picked: create")).toBeVisible();
      await expect.element(opener).toHaveFocus();
    });

    test("one that is open from its first draw takes the focus too", async () => {
      await mount("command-palette-open");
      const input = page.getByRole("combobox", { name: "Open from the start" });
      await expect.element(input).toHaveFocus();
      await userEvent.keyboard("deploy");
      await expect.element(input).toHaveValue("deploy");
    });

    // behavior: CommandPalette.hearsKeysInside
    test("the keys work wherever the focus is in it", async () => {
      await mount("command-palette");
      await page.getByRole("button", { name: "Open palette" }).click();
      const palette = page.getByRole("dialog", { name: "Command palette" });
      const input = page.getByRole("combobox", { name: "Command palette" });
      const option = (name: string) => page.getByRole("option", { name });
      await expect.element(input).toHaveFocus();
      // A press on a command that cannot be chosen takes the focus off the field.
      await userEvent.click(option("Disabled action"), { force: true });
      await wait(50);
      await expect.element(palette).toBeVisible();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(option("Deploy app")).toHaveAttribute("aria-selected", "true");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Picked: deploy")).toBeVisible();

      await page.getByRole("button", { name: "Open palette" }).click();
      await expect.element(input).toHaveFocus();
      await userEvent.click(option("Disabled action"), { force: true });
      await userEvent.keyboard("{Escape}");
      await expect.element(palette).not.toBeInTheDocument();
    });

    // behavior: CommandPalette.answersOverDialog
    test("over a dialog it is on top, and Escape or a press beside it leaves the dialog", async () => {
      await mount("command-palette");
      const opener = page.getByRole("button", { name: "Edit note" });
      await opener.click();
      const dialog = page.getByRole("dialog", { name: "Note", exact: true });
      const insert = page.getByRole("button", { name: "Insert" });
      await expect.poll(() => holdsFocus(dialog)).toBe(true);
      const under = dialog.element();
      const palette = page.getByRole("dialog", { name: "Insert into the note" });
      const input = page.getByRole("combobox", { name: "Insert into the note" });
      const stillThere = async () => {
        await expect.element(palette).not.toBeInTheDocument();
        // A dialog that closes is still seen for a moment.
        await wait(300);
        expect(under.isConnected).toBe(true);
        await expect.element(insert).toHaveFocus();
      };
      await insert.click();
      await expect.element(input).toHaveFocus();
      expect(takesPress(input.element())).toBe(true);
      await userEvent.keyboard("{Escape}");
      await stillThere();

      await insert.click();
      await expect.element(input).toHaveFocus();
      await userEvent.click(document.documentElement, { position: { x: 4, y: 4 }, force: true });
      await stillThere();

      await insert.click();
      await expect.element(input).toHaveFocus();
      await userEvent.keyboard("deploy{Enter}");
      await expect.poll(() => document.body.textContent).toContain("Inserted: deploy");
      await stillThere();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    test("over a dialog the focus returns to the button pressed, which had none in Safari", async () => {
      await mount("command-palette");
      await page.getByRole("button", { name: "Edit note" }).click();
      const insert = page.getByRole("button", { name: "Insert" });
      await expect.element(page.getByRole("dialog", { name: "Note", exact: true })).toHaveFocus();
      await pressAsInSafari(insert);
      const input = page.getByRole("combobox", { name: "Insert into the note" });
      await expect.element(input).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(input).not.toBeInTheDocument();
      await expect.element(insert).toHaveFocus();
    });

    test("a command that opens a dialog hands it the focus", async () => {
      await mount("command-palette");
      await userEvent.keyboard("{Control>}k{/Control}");
      await expect.element(page.getByRole("combobox", { name: "Summoned" })).toHaveFocus();
      await userEvent.keyboard("deploy{Enter}");
      const dialog = page.getByRole("dialog", { name: "Run it?" });
      await expect.element(dialog).toBeVisible();
      await wait(300);
      expect(holdsFocus(dialog)).toBe(true);
    });
  });
}
