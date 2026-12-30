import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCodeBlock(mount: Mount) {
  describe("CodeBlock", () => {
    const block = (id: string) => document.querySelector(`#${id} pre`) as HTMLElement;
    /** The text of each part that is in another color than the code around it, by its color. */
    const colored = (id: string) => {
      const code = getComputedStyle(block(id)).color;
      return [...block(id).querySelectorAll("span")]
        .filter((span) => span.children.length === 0 && span.textContent !== "")
        .filter((span) => getComputedStyle(span).color !== code)
        .map((span) => span.textContent);
    };

    test("the parts of the code are colored by its language, with its lines numbered or not", async () => {
      // behavior: CodeBlock.highlightsCode
      await mount("code-block");
      const parts = ["const", "3", "// sum", "return", '"done"'];
      expect(colored("plain")).toEqual(parts);
      expect(colored("numbered")).toEqual(parts);
      const colors = [...block("plain").querySelectorAll("span")].map(
        (span) => getComputedStyle(span).color,
      );
      // Each kind has its own; the two keywords share theirs.
      expect(new Set(colors).size).toBe(4);
      expect(block("plain").textContent).toBe('const total = 3; // sum\n\nreturn "done";');
      await page.getByRole("button", { name: "As text" }).click();
      await expect.poll(() => colored("plain")).toEqual([]);
      expect(colored("numbered")).toEqual([]);
      expect(block("plain").textContent).toBe('const total = 3; // sum\n\nreturn "done";');
    });

    test("the code is selected without the numbers of its lines", async () => {
      // behavior: CodeBlock.selectsText
      await mount("code-block");
      const number = block("numbered").querySelector("[data-line='2']") as HTMLElement;
      expect(getComputedStyle(number, "::before").content).toContain("2");
      const selection = getSelection();
      selection?.selectAllChildren(block("numbered"));
      expect(selection?.toString().replace(/\n+/g, "\n").trim()).toBe(
        'const total = 3; // sum\n \nreturn "done";',
      );
      await userEvent.keyboard("{Escape}");
      selection?.removeAllRanges();
    });
  });
}
