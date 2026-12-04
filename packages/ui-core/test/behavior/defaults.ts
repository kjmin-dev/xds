import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeDefaults(mount: Mount) {
  describe("Defaults", () => {
    test("a component takes what the closest Defaults gives, and its own props win", async () => {
      await mount("defaults");
      const classes = (name: string) =>
        page.getByRole("button", { name }).element().className.split(/\s+/);
      expect(classes("Save")).toEqual(
        expect.arrayContaining(["acme-button--primary", "acme-button--lg"]),
      );
      expect(classes("Skip")).toEqual(
        expect.arrayContaining(["acme-button--ghost", "acme-button--lg"]),
      );
      expect(classes("Nested")).toEqual(
        expect.arrayContaining(["acme-button--primary", "acme-button--sm"]),
      );
      expect(classes("Outside")).toEqual(
        expect.arrayContaining(["acme-button--secondary", "acme-button--md"]),
      );
      expect(classes("Retry")).not.toContain("acme-button--primary");
      expect(classes("Retry")).not.toContain("acme-button--lg");
      expect(page.getByText("Live").element().closest(".acme-badge")?.className).toMatch(
        /badge-success/,
      );
      // A large spinner is as tall as the large icon.
      const spinner = page.getByRole("status", { name: "Loading" }).element();
      expect(spinner.closest(".acme-spinner")?.getBoundingClientRect().height).toBe(
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue("--acme-size-spinner-lg"),
        ),
      );
    });
  });
}
