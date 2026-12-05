import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
export function describeCarousel(mount: Mount) {
  describe("Carousel", () => {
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
