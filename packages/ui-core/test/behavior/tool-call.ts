import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeToolCall(mount: Mount) {
  describe("ToolCall", () => {
    test("opens on what the tool was given and what it gave back", async () => {
      await mount("tool-call");
      const trigger = page.getByRole("button", { name: "Success search_docs" });
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      const panel = page.getByRole("region", { name: "Success search_docs" });
      await expect.element(panel).toMatchTextContent(/Input.*tokens.*Output.*12 pages/);
      await trigger.click();
      await expect.element(panel).not.toBeInTheDocument();
    });

    test("names its status and its sections with the labels", async () => {
      await mount("tool-call");
      await page.getByRole("button", { name: "실행 중 read_page" }).click();
      const panel = page.getByRole("region", { name: "실행 중 read_page" });
      await expect.element(panel).toMatchTextContent(/입력.*출력/);
    });
  });
}
