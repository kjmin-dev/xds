import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { TOAST, TONES } from "../scenarios/toast.ts";
import { wait } from "./helpers.ts";

export function describeToast(mount: Mount) {
  describe("Toast", () => {
    test("it is announced, and its action runs and closes it", async () => {
      await mount("toast");
      await page.getByRole("button", { name: "Delete a draft" }).click();
      const status = page.getByRole("status");
      await expect.element(status).toMatchTextContent(TOAST.message);
      await expect.element(status).toHaveAttribute("aria-live", "polite");
      await expect.element(status).toHaveAttribute("aria-atomic", "true");
      await expect.element(page.getByText("The draft is deleted.")).toBeVisible();
      await page.getByRole("button", { name: "Undo" }).click();
      await expect.element(page.getByText(TOAST.message)).not.toBeInTheDocument();
      await expect.element(page.getByText("The draft is there.")).toBeVisible();
    });

    test("it leaves on its own, but not while the pointer rests on it", async () => {
      await mount("toast");
      await page.getByRole("button", { name: "Delete a draft" }).click();
      const message = page.getByText(TOAST.message);
      await message.hover();
      await wait(TOAST.duration * 1.5);
      await expect.element(message).toBeVisible();
      await userEvent.unhover(message);
      await expect.element(message, { timeout: TOAST.duration * 3 }).not.toBeInTheDocument();
    });

    // behavior: Toast.marksTone
    test("each tone puts a mark of its own shape and color before the message", async () => {
      await mount("toast");
      const status = page.getByRole("status");
      const mark = () => status.element().querySelector("svg");
      await page.getByRole("button", { name: "Delete a draft" }).click();
      await expect.element(status).toMatchTextContent(TOAST.message);
      expect(mark()).toBeNull();
      const seen: (string | undefined)[][] = [];
      for (const tone of TONES) {
        await page.getByRole("button", { name: `Show ${tone}` }).click();
        await expect.poll(() => mark()?.getAttribute("class")).toContain(tone);
        seen.push([
          mark()?.querySelector("path")?.getAttribute("d") ?? undefined,
          getComputedStyle(mark() as SVGElement).color,
        ]);
        expect(mark()?.getAttribute("aria-hidden")).toBe("true");
        const message = page.getByText(TOAST.message).element().getBoundingClientRect();
        expect(mark()?.getBoundingClientRect().right).toBeLessThan(message.left);
      }
      expect(new Set(seen.map(([shape]) => shape)).size).toBe(TONES.length);
      expect(new Set(seen.map(([, color]) => color)).size).toBe(TONES.length);
    });
  });
}
