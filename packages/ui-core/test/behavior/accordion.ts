import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { QUESTIONS } from "../scenarios/accordion.ts";
import { holdsFocus } from "./helpers.ts";

export function describeAccordion(mount: Mount) {
  describe("Accordion", () => {
    test("each title reports whether its body is open, and points at it", async () => {
      await mount("accordion");
      const seats = page.getByRole("button", { name: QUESTIONS[1].title });
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      await expect.element(seats).toHaveAttribute("aria-expanded", "true");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "false");
      await expect.element(page.getByText(QUESTIONS[1].content)).toBeVisible();
      await expect.element(page.getByText(QUESTIONS[0].content)).not.toBeVisible();
      const panel = document.getElementById(seats.element().getAttribute("aria-controls") ?? "");
      expect(panel?.textContent).toContain(QUESTIONS[1].content);
    });

    test("opening one item closes the other, unless several may be open", async () => {
      await mount("accordion");
      const button = (name: string) => page.getByRole("button", { name });
      await button(QUESTIONS[0].title).click();
      await expect.element(button(QUESTIONS[0].title)).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText(QUESTIONS[0].content)).toBeVisible();
      await expect.element(button(QUESTIONS[1].title)).toHaveAttribute("aria-expanded", "false");
      await button("Privacy").click();
      await expect.element(button("Privacy")).toHaveAttribute("aria-expanded", "true");
      await expect.element(button("Notifications")).toHaveAttribute("aria-expanded", "true");
    });

    test("Enter and Space toggle the focused item", async () => {
      await mount("accordion");
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      await userEvent.tab();
      await expect.element(cancel).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "true");
      await userEvent.keyboard(" ");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "false");
    });

    test("a click with no press before it toggles an item that does not have focus", async () => {
      await mount("accordion");
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      const title = cancel.element();
      expect(holdsFocus(cancel)).toBe(false);
      // As from a script, a voice command or other assistive technology.
      if (title instanceof HTMLElement) title.click();
      await expect.element(cancel).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText(QUESTIONS[0].content)).toBeVisible();
    });
  });
}
