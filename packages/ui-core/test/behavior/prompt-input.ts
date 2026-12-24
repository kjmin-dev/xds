import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

const field = (name = "Ask agent") => page.getByRole("textbox", { name });
const textarea = () => field().element() as HTMLTextAreaElement;
const output = (name: string) => page.getByRole("status", { name });

export function describePromptInput(mount: Mount) {
  describe("PromptInput", () => {
    // behavior: PromptInput.entersText
    test("reports its whole text, and keeps the caret where the person types", async () => {
      await mount("prompt-input");
      await field().click();
      await userEvent.keyboard("Check docs");
      await expect.element(output("Prompt")).toHaveTextContent("Check docs");
      textarea().setSelectionRange(6, 6);
      await userEvent.keyboard("the ");
      await expect.element(output("Prompt")).toHaveTextContent("Check the docs");
      expect(textarea().selectionStart).toBe(10);
      await expect.element(field()).toHaveValue("Check the docs");
    });

    test("goes on showing the text of an owner that takes none", async () => {
      await mount("prompt-input");
      await field("Kept").click();
      await userEvent.keyboard("x");
      await expect.element(field("Kept")).toHaveValue("As it is");
    });

    // behavior: PromptInput.growsWithText
    test("grows with its text from two lines to eight, then scrolls", async () => {
      await mount("prompt-input");
      await expect.element(field()).toBeVisible();
      const line = Number.parseFloat(getComputedStyle(textarea()).lineHeight);
      const lines = () => Math.round((textarea().getBoundingClientRect().height / line) * 10) / 10;
      const fill = async (count: number) => {
        const text = Array.from({ length: count }, (_, index) => `Line ${index}`).join("\n");
        await field().fill(text);
        await expect.element(field()).toHaveValue(text);
      };
      expect(lines()).toBe(2);
      await fill(1);
      expect(lines()).toBe(2);
      await fill(5);
      expect(lines()).toBe(5);
      expect(textarea().scrollHeight).toBeLessThanOrEqual(textarea().clientHeight + 1);
      await fill(12);
      expect(lines()).toBe(8);
      expect(textarea().scrollHeight).toBeGreaterThan(textarea().clientHeight);
      // A line that wraps is as many lines as it takes.
      await field().fill("word ".repeat(200).trim());
      expect(lines()).toBeGreaterThan(2);
      await field().fill("");
      expect(lines()).toBe(2);
    });

    // behavior: PromptInput.reportsTriggers
    test("reports a mention or a command as it is typed, before the caret", async () => {
      await mount("prompt-input");
      await field().click();
      await userEvent.keyboard("ask  now");
      textarea().setSelectionRange(4, 4);
      await userEvent.keyboard("@al");
      await expect.element(output("Triggered")).toMatchTextContent(/^@: @:a @:al$/);
      await expect.element(field()).toHaveValue("ask @al now");
      textarea().setSelectionRange(0, 0);
      await userEvent.keyboard("/");
      await expect.element(output("Triggered")).toHaveTextContent("@: @:a @:al /:");
    });

    // behavior: PromptInput.submitsOnEnter
    test("Enter submits, Shift+Enter starts a line, and an input method's Enter does neither", async () => {
      await mount("prompt-input");
      await field().click();
      // Nothing to submit yet.
      await userEvent.keyboard("{Enter}");
      await expect.element(field()).toHaveValue("");
      await userEvent.keyboard("one{Shift>}{Enter}{/Shift}two");
      await expect.element(field()).toHaveValue("one\ntwo");
      await expect.element(output("Submitted")).toHaveTextContent("");
      const composing = new KeyboardEvent("keydown", {
        key: "Enter",
        isComposing: true,
        bubbles: true,
        cancelable: true,
      });
      textarea().dispatchEvent(composing);
      // Left to the input method, which takes the word.
      expect(composing.defaultPrevented).toBe(false);
      await expect.element(output("Submitted")).toHaveTextContent("");
      await userEvent.keyboard("{Enter}");
      await expect.element(output("Submitted")).toHaveTextContent("one two");
      await expect.element(field()).toHaveValue("");
    });

    test("the focus stays on its button as Send becomes Stop, and Send with nothing to send", async () => {
      await mount("prompt-input");
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      (button("Ask").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(button("Stop")).toHaveFocus();
      await expect.element(button("Stop")).not.toHaveAttribute("aria-disabled");
      await userEvent.keyboard("{Enter}");
      await expect.element(button("Ask")).toHaveFocus();
      await expect.element(button("Ask")).toHaveAttribute("aria-disabled", "true");
      await userEvent.keyboard("{Enter}");
      await expect.element(button("Ask")).toBeVisible();
      await expect.element(output("Submitted")).toHaveTextContent("Hello");
    });

    test("goes on showing the model of an owner that takes no other", async () => {
      await mount("prompt-input");
      const model = page.getByRole("combobox", { name: "Model" }).last();
      await expect.element(model).toHaveValue("large");
      await model.selectOptions("small");
      await expect.element(model).toHaveValue("large");
    });

    test("names its model choice and the attachment a button removes", async () => {
      await mount("prompt-input");
      const model = page.getByRole("combobox", { name: "Model" }).first();
      await model.selectOptions("deep");
      await expect.element(model).toHaveValue("deep");
      await page.getByRole("button", { name: "Remove notes.md" }).click();
      await expect.element(output("Removed")).toHaveTextContent("a1");
    });
  });
}
