import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { holdsFocus, tab } from "./helpers.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });

/** Which of these a person can see: a navigation that does not fit is not drawn. */
const seen = (...names: string[]) => names.filter((name) => button(name).query() !== null);

export function describeAppShell(mount: Mount) {
  describe("AppShell", () => {
    const { innerWidth: width, innerHeight: height } = window;
    beforeEach(() => page.viewport(1200, 800));
    afterEach(() => page.viewport(width, height));

    // behavior: AppShell.adaptsToWidth
    test("shows the navigation that suits its own width, and keeps its content", async () => {
      await mount("app-shell");
      const frame = document.getElementById("frame") as HTMLElement;
      const places = () => seen("Sidebar place", "Rail place", "Tab place");
      const sizes = page.getByRole("status", { name: "Sizes" });
      const note = page.getByRole("textbox", { name: "Note" });
      const field = note.element();
      await note.fill("Kept");
      await expect.poll(places).toEqual(["Tab place"]);
      frame.style.width = "700px";
      await expect.poll(places).toEqual(["Rail place"]);
      await expect.element(sizes).toHaveTextContent("compact medium");
      frame.style.width = "1000px";
      await expect.poll(places).toEqual(["Sidebar place"]);
      await expect.element(sizes).toHaveTextContent("compact medium expanded");
      // The same field, and not one drawn again: with it goes any state the content has.
      expect(note.element()).toBe(field);
      await expect.element(note).toHaveValue("Kept");
      // A size class the app gives wins over the width.
      expect(seen("Given place", "Given tab")).toEqual(["Given place"]);
      for (const navigation of page.getByRole("navigation").elements())
        expect(navigation.getAttribute("aria-label")).toBe("Navigation");
    });

    test("a compact shell without a tab bar offers its sidebar in the drawer", async () => {
      await mount("app-shell");
      await expect.poll(() => seen("All places")).toEqual([]);
      await button("Open the places").click();
      const drawer = page.getByRole("dialog", { name: "Navigation" });
      await expect.element(drawer.getByRole("button", { name: "All places" })).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(drawer).not.toBeInTheDocument();
    });

    // behavior: AppShell.drawerIsModal
    test("the drawer takes the focus, keeps it, and gives it back", async () => {
      await mount("app-shell");
      const opener = button("Open the drawer");
      await opener.click();
      const drawer = page.getByRole("dialog", { name: "Navigation" });
      await expect.element(drawer).toHaveAttribute("aria-modal", "true");
      await expect.poll(() => holdsFocus(drawer)).toBe(true);
      for (let stop = 0; stop < 4; stop++) {
        await tab();
        await expect.poll(() => holdsFocus(drawer)).toBe(true);
      }
      await userEvent.keyboard("{Escape}");
      await expect.element(drawer).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
      await opener.click();
      await expect.element(drawer).toBeVisible();
      // Beside the drawer, on the scrim.
      await userEvent.click(document.elementFromPoint(1100, 700) as Element, {
        position: { x: 1100, y: 700 },
      });
      await expect.element(drawer).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });
  });
}
