import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab, wait } from "./helpers.ts";

export function describeSources(mount: Mount) {
  describe("Sources", () => {
    const spec = () => page.getByRole("button", { name: /Spec/ });
    const notes = () => page.getByRole("button", { name: /Notes/ });
    const preview = () => page.getByText("Names of the parts.");
    const surface = () => preview().element().parentElement;
    const selected = () => page.getByRole("status", { name: "Selected source" });

    // behavior: Sources.previewsCitation
    test("a citation shows its source under the pointer, and a press still chooses it", async () => {
      await mount("sources");
      await expect.element(preview()).not.toBeInTheDocument();
      await spec().hover();
      await expect.element(preview()).toBeVisible();
      // One by one: whether there is whitespace between them is up to each library's compiler.
      const parts = [...(surface()?.children ?? [])].map((part) => part.textContent?.trim());
      expect(parts).toEqual(["Spec", "example.com", "Names of the parts."]);
      await spec().click();
      await expect.element(selected()).toHaveTextContent("doc-1");
      await page.getByRole("button", { name: "Before" }).hover();
      await expect.element(preview()).not.toBeInTheDocument();
    });

    test("the keyboard's focus shows it too, and Escape closes it", async () => {
      await mount("sources");
      await tab();
      await tab();
      await expect.element(spec()).toHaveFocus();
      await expect.element(preview()).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(preview()).not.toBeInTheDocument();
      await expect.element(spec()).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(selected()).toHaveTextContent("doc-1");
    });

    test("a source with only a title has no preview, and a list shows its snippets", async () => {
      await mount("sources");
      await notes().hover();
      await wait(700);
      await expect.element(page.getByText("Notes").nth(1)).not.toBeInTheDocument();
      await expect.element(page.getByText("Steps.")).toBeVisible();
    });
  });
}
