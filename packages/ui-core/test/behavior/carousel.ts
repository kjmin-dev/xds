import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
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
  });
}
