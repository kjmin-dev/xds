import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

const places = (label: string) => page.getByRole("navigation", { name: label, exact: true });

/** The names of the places that say they are the current page. */
const current = (label: string) =>
  places(label)
    .getByRole("button")
    .elements()
    .filter((place) => place.getAttribute("aria-current") === "page")
    .map((place) => place.getAttribute("aria-label") ?? place.textContent.replace(/\s/g, ""));

export function describeSidebar(mount: Mount) {
  describe("Sidebar", () => {
    // behavior: Sidebar.saysCurrent
    test("the current place alone says it is the current page", async () => {
      await mount("sidebar");
      await expect.poll(() => current("Open")).toEqual(["Saved99+"]);
      expect(current("Collapsed")).toEqual(["Saved"]);
      await places("Open").getByRole("button", { name: "Home" }).click();
      await expect.poll(() => current("Open")).toEqual(["Home"]);
      expect(current("Collapsed")).toEqual(["Home"]);
    });

    // behavior: Sidebar.keepsNamesCollapsed
    test("collapsed, the places keep their names and show no words", async () => {
      await mount("sidebar");
      for (const name of ["Home", "Saved", "People"]) {
        const place = places("Collapsed").getByRole("button", { name, exact: true });
        await expect.element(place).toBeVisible();
        expect(place.element().textContent).toBe("");
      }
    });

    // behavior: Sidebar.keepsEdgesInView
    test("the places scroll between a header and a footer that stay", async () => {
      await mount("sidebar");
      const place = (name: string) => places("Long").getByRole("button", { name, exact: true });
      await expect.element(place("Header")).toBeVisible();
      // From the top of the sidebar, since the page may scroll as well.
      const box = (name: string) => {
        const { top, bottom } = place(name).element().getBoundingClientRect();
        const frame = places("Long").element().getBoundingClientRect().top;
        return { top: top - frame, bottom: bottom - frame };
      };
      const edges = () => ["Header", "Footer"].map(box);
      const before = edges();
      expect(box("Footer").bottom).toBeLessThanOrEqual(240);
      expect(box("Place 29").top).toBeGreaterThan(240);
      place("Place 29").element().scrollIntoView();
      await expect
        .poll(() => box("Place 29").bottom)
        .toBeLessThanOrEqual(before[1]?.top ?? Number.NaN);
      expect(edges()).toEqual(before);
    });
  });
}
