import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeAgentApproval(mount: Mount) {
  describe("AgentApproval", () => {
    test("a decision takes the place of its buttons, and is announced", async () => {
      await mount("agent-approval");
      const release = page.getByRole("region", { name: "Deploy release" });
      await expect.element(release.getByText("High risk")).toBeVisible();
      await release.getByRole("button", { name: "Edit" }).click();
      await expect.element(release.getByRole("status")).toHaveTextContent("Edited");
      await expect.element(release.getByRole("button")).not.toBeInTheDocument();
    });

    test("names its risk, its status and its buttons with the labels", async () => {
      await mount("agent-approval");
      const index = page.getByRole("region", { name: "Create index" });
      await expect.element(index.getByText("낮은 위험")).toBeVisible();
      await index.getByRole("button", { name: "승인" }).click();
      await expect.element(index.getByRole("status")).toHaveTextContent("승인됨");
    });
  });
}
