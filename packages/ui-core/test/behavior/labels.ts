import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeLabels(mount: Mount) {
  describe("Labels", () => {
    test("a component names its parts with the closest Labels, and its own label wins", async () => {
      await mount("labels");
      const dismiss = (message: string) =>
        page.getByText(message).element().closest(".acme-banner")?.querySelector("button");
      expect(dismiss("Saved")?.getAttribute("aria-label")).toBe("닫기");
      expect(dismiss("Nested")?.getAttribute("aria-label")).toBe("숨기기");
      expect(dismiss("Own")?.getAttribute("aria-label")).toBe("Own");
      expect(dismiss("Korean preset")?.getAttribute("aria-label")).toBe("닫기");
      expect(dismiss("Arabic override")?.getAttribute("aria-label")).toBe("إخفاء");
      expect(dismiss("Arabic RTL")?.getAttribute("aria-label")).toBe("تجاهل");
      const arabicNoDir = page.getByText("Arabic override").element().closest(".acme-banner");
      const arabicRtl = page.getByText("Arabic RTL").element().closest(".acme-banner");
      if (!arabicNoDir || !arabicRtl) throw new Error("expected Arabic banners");
      expect(getComputedStyle(arabicNoDir).direction).toBe("ltr");
      expect(getComputedStyle(arabicRtl).direction).toBe("rtl");
      expect(dismiss("Outside")?.getAttribute("aria-label")).toBe("Dismiss");
      await expect.element(page.getByRole("button", { name: "지우기" })).toBeInTheDocument();
      await page.getByRole("button", { name: /Day/ }).click();
      await expect.element(page.getByRole("button", { name: "이전 달" })).toBeVisible();
      await expect.element(page.getByRole("button", { name: "다음 달" })).toBeVisible();
    });
  });
}
