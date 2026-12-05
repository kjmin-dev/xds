import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
export function describeSteps(mount: Mount) {
  describe("Steps", () => {
    test("reports an ordered flow, respects disabled steps and has no orphan tab panels", async () => {
      await mount("steps");
      const flow = page.getByRole("list", { name: "Checkout" });
      expect(flow.element().querySelector('[aria-current="step"]')?.textContent).toContain(
        "Delivery",
      );
      await flow.getByRole("button", { name: "Account" }).click();
      await expect
        .poll(() => flow.element().querySelector('[aria-current="step"]')?.textContent)
        .toContain("Account");
      await expect.element(flow.getByRole("button", { name: "Payment" })).toBeDisabled();
      expect(flow.element().querySelector('[role="tab"]')).toBeNull();
      expect(
        page.getByRole("list", { name: "Read only" }).element().querySelector("button"),
      ).toBeNull();
      expect(flow.element().textContent).toContain("Completed");
      expect(flow.element().textContent).toContain("Choose an address");
      await expect
        .element(flow.getByRole("button", { name: "Account" }))
        .toHaveAccessibleDescription("Completed");
      const delivery = flow.getByRole("button", { name: "Delivery" });
      await expect.element(delivery).toHaveAccessibleDescription("Choose an address");
      await expect.element(delivery).toHaveAttribute("aria-invalid", "true");
    });
  });
}
