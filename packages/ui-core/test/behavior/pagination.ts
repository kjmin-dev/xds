import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { DEFAULT_LABELS } from "../../src/labels.ts";
import type { Mount } from "../behavior.ts";

export function describePagination(mount: Mount) {
  describe("Pagination", () => {
    // The buttons of a pagination, by the names a person hears, in order.
    const names = (nav: Locator) =>
      nav
        .getByRole("button")
        .elements()
        .map((button) => button.getAttribute("aria-label") ?? button.textContent?.trim());

    test("a pagination is a landmark of the steps and the pages, with the page shown current", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: DEFAULT_LABELS.pagination });
      await expect.element(nav).toBeVisible();
      expect(names(nav)).toEqual([
        DEFAULT_LABELS.previousPage,
        "1",
        "2",
        "3",
        "12",
        DEFAULT_LABELS.nextPage,
      ]);
      await expect
        .element(nav.getByRole("button", { name: "1", exact: true }))
        .toHaveAttribute("aria-current", "page");
      // Nothing before the first page, so the step back is unavailable, though it can be reached.
      const previous = nav.getByRole("button", { name: DEFAULT_LABELS.previousPage });
      await expect.element(previous).toHaveAttribute("aria-disabled", "true");
      expect(previous.element().hasAttribute("disabled")).toBe(false);
      // The ellipsis and the chevrons are decoration.
      const gap = nav.element().querySelector(".acme-pagination__gap");
      expect(gap?.getAttribute("aria-hidden")).toBe("true");
      for (const icon of nav.element().querySelectorAll("svg")) {
        expect(icon.getAttribute("aria-hidden")).toBe("true");
      }
    });

    test("a page and the steps change the page, and the pages around it follow", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: DEFAULT_LABELS.pagination });
      await nav.getByRole("button", { name: "3", exact: true }).click();
      await expect.element(page.getByText("Showing page 3")).toBeVisible();
      await nav.getByRole("button", { name: DEFAULT_LABELS.nextPage }).click();
      await expect.element(page.getByText("Showing page 4")).toBeVisible();
      expect(names(nav)).toEqual([
        DEFAULT_LABELS.previousPage,
        "1",
        "4",
        "12",
        DEFAULT_LABELS.nextPage,
      ]);
      await expect
        .element(nav.getByRole("button", { name: "4", exact: true }))
        .toHaveAttribute("aria-current", "page");
      await nav.getByRole("button", { name: DEFAULT_LABELS.previousPage }).click();
      await expect.element(page.getByText("Showing page 3")).toBeVisible();
    });

    test("the step on keeps the focus at the last page, and does nothing there", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: DEFAULT_LABELS.pagination });
      await nav.getByRole("button", { name: "12", exact: true }).click();
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
      const next = nav.getByRole("button", { name: DEFAULT_LABELS.nextPage });
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      await nav.getByRole("button", { name: DEFAULT_LABELS.previousPage }).click();
      await expect.element(page.getByText("Showing page 11")).toBeVisible();
      // From the keyboard: the step on, then pressed again at the end.
      next.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
      await expect.element(next).toHaveFocus();
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
      // The page shown is not a way anywhere else.
      await nav.getByRole("button", { name: "12", exact: true }).click();
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
    });

    test("a pagination whose owner keeps its page stays on it", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: "Kept" });
      await nav.getByRole("button", { name: "3", exact: true }).click();
      await expect
        .element(nav.getByRole("button", { name: "2", exact: true }))
        .toHaveAttribute("aria-current", "page");
    });

    test("a pagination with no value keeps its own, from its default, with its own step names", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: "Own" });
      expect(names(nav)).toEqual(["Back", "1", "6", "7", "8", "On"]);
      await expect
        .element(nav.getByRole("button", { name: "On" }))
        .toHaveAttribute("aria-disabled", "true");
      await nav.getByRole("button", { name: "Back" }).click();
      await expect
        .element(nav.getByRole("button", { name: "7", exact: true }))
        .toHaveAttribute("aria-current", "page");
    });
  });
}
