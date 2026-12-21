import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeTier3(mount: Mount) {
  describe("Tier 3 AI & Agentic primitives", () => {
    test("AgentApproval approves and announces status", async () => {
      await mount("tier3");
      const approve = page.getByRole("button", { name: "Approve" });
      await approve.click();
      await expect
        .element(page.getByRole("region", { name: "Deploy release" }).getByRole("status"))
        .toHaveTextContent("Approved");
    });

    test("Conversation jump-to-latest hides button once at bottom", async () => {
      await mount("tier3");
      const jump = page.getByRole("button", { name: "Jump to latest" });
      await expect.element(jump).toBeVisible();
      await jump.click();
      await expect.element(jump).not.toBeInTheDocument();
    });

    test("Message navigates branches and toggles feedback", async () => {
      await mount("tier3");
      await page.getByRole("button", { name: "Next branch" }).click();
      await expect.element(page.getByText("2 / 2")).toBeVisible();
      const helpful = page.getByRole("button", { name: "Helpful", exact: true });
      await helpful.click();
      await expect.element(helpful).toHaveAttribute("aria-pressed", "true");
    });

    test("Reasoning and ToolCall toggle disclosure panels", async () => {
      await mount("tier3");
      const reasoningBtn = page.getByRole("button", { name: /Thinking/ });
      await expect.element(reasoningBtn).toHaveAttribute("aria-expanded", "false");
      await reasoningBtn.click();
      await expect.element(reasoningBtn).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText("Check constraints")).toBeVisible();

      const toolBtn = page.getByRole("button", { name: /search_docs/ });
      await expect.element(toolBtn).toHaveAttribute("aria-expanded", "false");
      await toolBtn.click();
      await expect.element(toolBtn).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText("ok")).toBeVisible();
    });

    test("Sources selects citation and PromptInput submits and detects triggers", async () => {
      await mount("tier3");
      await page.getByRole("button", { name: /Spec/ }).click();
      await expect
        .element(page.getByRole("status", { name: "Selected source" }))
        .toHaveTextContent("doc-1");

      const textarea = page.getByRole("textbox", { name: "Ask agent" });
      await textarea.fill("Check @docs");
      await expect
        .element(page.getByRole("status", { name: "Triggered" }))
        .toHaveTextContent("@:docs");
      await page.getByRole("button", { name: "Send" }).click();
      await expect
        .element(page.getByRole("status", { name: "Submitted" }))
        .toHaveTextContent("Check @docs");
    });
  });
}
