import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { wait } from "./helpers.ts";

export function describeReasoning(mount: Mount) {
  describe("Reasoning", () => {
    test("opens on its steps, each with its detail and its status", async () => {
      await mount("reasoning");
      const trigger = page.getByRole("button", { name: /Thinking/ });
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      const steps = page.getByRole("group", { name: /Thinking/ }).getByRole("listitem");
      await expect.element(steps.nth(0)).toMatchTextContent(/Success\s+Check constraints/);
      await expect.element(page.getByText("Two foreign keys")).toBeVisible();
      await expect.element(steps.nth(1)).toMatchTextContent(/Running\s+Plan the batches/);
    });

    // behavior: Reasoning.opensFromFindInPage
    test("find in page opens a closed one", async () => {
      await mount("reasoning");
      const trigger = page.getByRole("button", { name: /Thinking/ });
      const panel = document.getElementById(
        trigger.element().getAttribute("aria-controls") ?? "",
      ) as HTMLElement;
      await expect.element(panel).toHaveAttribute("hidden", "until-found");
      // It takes no room, and the search skips what `visibility` hides.
      expect(panel.getBoundingClientRect().height).toBe(0);
      expect(getComputedStyle(panel).visibility).toBe("visible");
      // What the browser sends a hidden element it is about to show.
      panel.dispatchEvent(new Event("beforematch", { bubbles: true }));
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      await expect.element(panel).not.toHaveAttribute("hidden");
    });

    // behavior: Reasoning.countsElapsed
    test("counts the seconds while it streams, and keeps the last", async () => {
      await mount("reasoning");
      const counting = page.getByRole("button", { name: /Counting/ });
      const stream = page.getByRole("button", { name: "Stream" });
      const seconds = () =>
        Number(/(\d+)s$/.exec(counting.element().textContent?.trim() ?? "")?.[1]);
      await expect.element(counting).not.toMatchTextContent(/\ds/);
      await stream.click();
      await expect.poll(seconds).toBe(0);
      await expect.poll(seconds, { timeout: 3000 }).toBe(1);
      await expect.poll(seconds, { timeout: 3000 }).toBe(2);
      await stream.click();
      const last = seconds();
      await wait(1200);
      expect(seconds()).toBe(last);
      // It thinks again: the count begins anew.
      await stream.click();
      await expect.poll(seconds).toBe(0);
    });
  });
}
