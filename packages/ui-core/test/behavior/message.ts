import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeMessage(mount: Mount) {
  describe("Message", () => {
    test("its text is selected", async () => {
      // behavior: Message.selectsText
      await mount("message");
      const text = document.querySelector(".acme-message__content");
      const selection = getSelection();
      selection?.selectAllChildren(text as Element);
      expect(selection?.toString().trim()).toBe(text?.textContent.trim());
      expect(selection?.toString()).not.toBe("");
      expect(getComputedStyle(text as Element).userSelect).not.toBe("none");
      selection?.removeAllRanges();
    });

    test("goes through its branches and takes feedback", async () => {
      await mount("message");
      await expect.element(page.getByText("Step 1 of 2")).toBeInTheDocument();
      await page.getByRole("button", { name: "Next branch" }).click();
      await expect.element(page.getByText("2 / 2")).toBeVisible();
      await expect.element(page.getByText("Step 2 of 2")).toBeInTheDocument();
      const next = page.getByRole("button", { name: "Next branch" });
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      const helpful = page.getByRole("button", { name: "Helpful", exact: true });
      await helpful.click();
      await expect.element(helpful).toHaveAttribute("aria-pressed", "true");
    });

    test("the button of a branch at an end keeps the focus, and does nothing", async () => {
      await mount("message");
      const button = (name: string) => page.getByRole("button", { name });
      await expect.element(button("Previous branch")).toHaveAttribute("aria-disabled", "true");
      (button("Next branch").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("2 / 2")).toBeVisible();
      await expect.element(button("Next branch")).toHaveAttribute("aria-disabled", "true");
      await expect.element(button("Next branch")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("2 / 2")).toBeVisible();
      await expect.element(button("Previous branch")).not.toHaveAttribute("aria-disabled");
    });

    test("without an author, is from what the labels call its role", async () => {
      await mount("message");
      await expect.element(page.getByText("어시스턴트")).toBeVisible();
    });

    // behavior: Message.animatesStreaming
    test("its cursor pulses while it streams, and stays still under reduced motion", async () => {
      await mount("message");
      const cursor = () => document.querySelector('#arriving [aria-hidden="true"]');
      await expect.poll(cursor).not.toBeNull();
      const pulse = () => cursor()?.getAnimations() ?? [];
      expect(pulse().map(({ playState }) => playState)).toEqual(["running"]);
      const effect = pulse()[0]?.effect;
      if (!(effect instanceof KeyframeEffect)) throw new Error("the cursor has no keyframes");
      expect(effect.getKeyframes()[0]).toHaveProperty("opacity");
      document.documentElement.dataset.motion = "reduced";
      try {
        expect(pulse()).toEqual([]);
        expect(getComputedStyle(cursor() as Element).opacity).toBe("1");
      } finally {
        delete document.documentElement.dataset.motion;
      }
      await page.getByRole("button", { name: "Finish" }).click();
      await expect.poll(cursor).toBeNull();
    });
  });
}
