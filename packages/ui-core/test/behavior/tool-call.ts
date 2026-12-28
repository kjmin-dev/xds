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
      const panel = page.getByRole("group", { name: "Success search_docs" });
      await expect.element(panel).toMatchTextContent(/Input.*tokens.*Output.*12 pages/);
      await trigger.click();
      await expect.element(panel).not.toBeInTheDocument(); // No assistive technology reaches it.
    });

    // behavior: ToolCall.opensFromFindInPage
    test("find in page opens a closed one", async () => {
      await mount("tool-call");
      const trigger = page.getByRole("button", { name: "Success search_docs" });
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

    test("names its status and its sections with the labels", async () => {
      await mount("tool-call");
      await page.getByRole("button", { name: "실행 중 read_page" }).click();
      const panel = page.getByRole("group", { name: "실행 중 read_page" });
      await expect.element(panel).toMatchTextContent(/입력.*출력/);
    });
  });
}
