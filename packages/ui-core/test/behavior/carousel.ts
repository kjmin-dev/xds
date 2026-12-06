import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";
export function describeCarousel(mount: Mount) {
  describe("Carousel", () => {
    test("empty and single-slide carousels have no enabled navigation", async () => {
      await mount("carousel");
      for (const label of ["Empty", "Single"]) {
        const group = page.getByRole("region", { name: label });
        await expect.element(group.getByRole("button", { name: "Next slide" })).toBeDisabled();
        await expect.element(group.getByRole("button", { name: "Previous slide" })).toBeDisabled();
      }
    });
    test("an external index change respects reduced motion", async () => {
      const original = window.matchMedia.bind(window);
      const preference = vi
        .spyOn(window, "matchMedia")
        .mockImplementation((query) =>
          original(query === "(prefers-reduced-motion: reduce)" ? "(min-width: 0px)" : query),
        );
      const viewport: { scrollTo(options: ScrollToOptions): void } = Element.prototype;
      const scroll = vi.spyOn(viewport, "scrollTo");
      try {
        await mount("carousel");
        await page.getByRole("button", { name: "Show release" }).click();
        await expect
          .poll(() =>
            scroll.mock.calls.some(
              ([options]) =>
                typeof options === "object" &&
                (options.left ?? 0) > 0 &&
                options.behavior === "instant",
            ),
          )
          .toBe(true);
        expect(
          scroll.mock.calls.some(
            ([options]) => typeof options === "object" && options.behavior === "smooth",
          ),
        ).toBe(false);
      } finally {
        scroll.mockRestore();
        preference.mockRestore();
      }
    });
    test("controlled navigation, wraparound and indicators agree", async () => {
      await mount("carousel");
      const region = page.getByRole("region", { name: "Reports" });
      const btn = (name: string) => region.getByRole("button", { name, exact: true });
      await expect.element(btn("First")).toHaveAttribute("aria-current", "true");
      await btn("Previous slide").click();
      await expect.element(btn("Second")).toHaveAttribute("aria-current", "true");
      await btn("Next slide").click();
      await expect.element(btn("First")).toHaveAttribute("aria-current", "true");
      await btn("Second").click();
      await expect.element(btn("Second")).toHaveAttribute("aria-current", "true");
    });
    test("a slide added later is shown once it is in view, and the others are not", async () => {
      await mount("carousel");
      const region = page.getByRole("region", { name: "Growing" });
      const slide = (name: string) =>
        region.getByRole("group", { name, exact: true, includeHidden: true });
      const state = () =>
        ["Alpha", "Beta", "Gamma"].map((name) => {
          const element = slide(name).element() as HTMLElement;
          return `${name} ${element.inert ? "inert" : "live"} ${element.getAttribute("aria-hidden") ?? "false"}`;
        });
      await page.getByRole("button", { name: "Add slide" }).click();
      await expect.poll(state).toEqual(["Alpha live false", "Beta inert true", "Gamma inert true"]);
      await region.getByRole("button", { name: "Gamma", exact: true }).click();
      await expect.poll(state).toEqual(["Alpha inert true", "Beta inert true", "Gamma live false"]);
      await expect.element(region.getByRole("group", { name: "Gamma" })).toBeVisible();
    });
    test("what a slide out of view holds is out of the tab order", async () => {
      await mount("carousel");
      const region = page.getByRole("region", { name: "Reports" });
      const hidden = region
        .getByRole("group", { name: "Second", exact: true, includeHidden: true })
        .element() as HTMLElement;
      await expect.poll(() => hidden.inert).toBe(true);
      const inside = hidden.appendChild(document.createElement("button"));
      inside.textContent = "Inside";
      const previous = region.getByRole("button", { name: "Previous slide" });
      (
        page
          .getByRole("region", { name: "Single" })
          .getByRole("button", { name: "Only" })
          .element() as HTMLElement
      ).focus();
      const visited: (Element | null)[] = [];
      for (let stop = 0; stop < 4 && document.activeElement !== previous.element(); stop++) {
        await tab();
        visited.push(document.activeElement);
      }
      expect(visited.at(-1)).toBe(previous.element());
      expect(visited).not.toContain(inside);
    });
    test("the focus ring is the focus color, not the text's", async () => {
      await mount("carousel");
      const probe = document.body.appendChild(document.createElement("span"));
      probe.style.color = "var(--acme-color-border-focus)";
      const next = page
        .getByRole("region", { name: "Reports" })
        .getByRole("button", { name: "Next slide" });
      (
        page
          .getByRole("region", { name: "Reports" })
          .getByRole("button", { name: "Previous slide" })
          .element() as HTMLElement
      ).focus();
      await tab();
      await expect.element(next).toHaveFocus();
      expect(getComputedStyle(next.element()).outlineColor).toBe(getComputedStyle(probe).color);
    });
  });
}
