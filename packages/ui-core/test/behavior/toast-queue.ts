import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { QUEUED } from "../scenarios/toast-queue.ts";
import { TOAST } from "../scenarios/toast.ts";

export function describeToastQueue(mount: Mount) {
  describe("ToastQueue", () => {
    test("it shows the toasts one at a time, in order, each announced on its own", async () => {
      await mount("toast-queue");
      await page.getByRole("button", { name: "Archive two" }).click();
      const status = page.getByRole("status");
      await expect.element(status).toMatchTextContent(QUEUED[0]);
      expect(status.element().textContent).not.toContain(QUEUED[1]);
      // Each with its own tone.
      const mark = () => status.element().querySelector("svg")?.getAttribute("class");
      expect(mark()).toContain("success");
      await expect.element(page.getByText("Left: 2")).toBeVisible();
      await expect.element(status, { timeout: TOAST.duration * 3 }).toMatchTextContent(QUEUED[1]);
      expect(status.element().textContent).not.toContain(QUEUED[0]);
      expect(mark()).toContain("danger");
      await expect
        .element(page.getByText("Left: 0"), { timeout: TOAST.duration * 3 })
        .toBeVisible();
      await expect.element(page.getByText(QUEUED[1])).not.toBeInTheDocument();
    });

    test("one raised again while the same waits takes its place", async () => {
      await mount("toast-queue");
      await page.getByRole("button", { name: "Archive two" }).click();
      await page.getByRole("button", { name: "Archive the monthly again" }).click();
      await expect.element(page.getByText("Left: 2")).toBeVisible();
    });
  });
}
