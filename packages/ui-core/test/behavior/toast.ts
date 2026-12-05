import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { TOAST } from "../scenarios/toast.ts";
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
  });
}
