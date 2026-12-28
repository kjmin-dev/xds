import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";

export function describeSplitter(mount: Mount) {
  describe("Splitter", () => {
    const group = (name: string) => page.getByRole("group", { name });
    const handle = (name: string) => group(name).getByRole("separator", { name: "Resize pane" });

    /** Drags a splitter's handle to a point of the splitter, given as shares of its box. */
    async function drag(name: string, x: number, y: number) {
      const box = group(name).element().getBoundingClientRect();
      await userEvent.dragAndDrop(handle(name), group(name), {
        targetPosition: { x: box.width * x, y: box.height * y },
      });
    }

    test("exposes a focusable separator and respects panel limits during keyboard resize", async () => {
      await mount("splitter");
      const separator = handle("Workspace");
      await expect.element(separator).toHaveAttribute("aria-orientation", "vertical");
      await tab();
      await expect.element(separator).toHaveFocus();
      await expect.element(separator).toHaveAttribute("aria-valuenow", "40");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(separator).toHaveAttribute("aria-valuenow", "41");
      await userEvent.keyboard("{End}");
      await expect.element(separator).toHaveAttribute("aria-valuenow", "70");
      await userEvent.keyboard("{Home}");
      await expect.element(separator).toHaveAttribute("aria-valuenow", "20");
    });

    test("a drag of the separator resizes the panes, as far as their limits", async () => {
      await mount("splitter");
      const separator = handle("Workspace");
      const first = group("Workspace").getByText("Files").element();
      const before = first.getBoundingClientRect().width;
      // Past the end: the second pane keeps its smallest share.
      await drag("Workspace", 0.95, 0.5);
      await expect.element(separator).toHaveAttribute("aria-valuenow", "70");
      expect(first.getBoundingClientRect().width).toBeGreaterThan(before);
      await drag("Workspace", 0.05, 0.5);
      await expect.element(separator).toHaveAttribute("aria-valuenow", "20");
      // To a point between the limits, where the first pane ends within the handle's width of it.
      await drag("Workspace", 0.5, 0.5);
      const box = group("Workspace").element().getBoundingClientRect();
      const reach = () => (first.getBoundingClientRect().right - box.left) / box.width;
      // Polled: the panes may be drawn a moment after the drag ends.
      await expect.poll(() => Math.abs(reach() - 0.5)).toBeLessThan(0.03);
    });

    test("a drag follows the panes from right to left", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("splitter");
        const separator = handle("Workspace");
        await expect.element(separator).toHaveAttribute("aria-valuenow", "40");
        // The first pane is at the right: toward the left edge it grows.
        await drag("Workspace", 0.05, 0.5);
        await expect.element(separator).toHaveAttribute("aria-valuenow", "70");
        await drag("Workspace", 0.95, 0.5);
        await expect.element(separator).toHaveAttribute("aria-valuenow", "20");
      } finally {
        document.documentElement.dir = previous;
      }
    });

    test("a drag resizes panes one over the other along the column", async () => {
      await mount("splitter");
      const separator = handle("Editor");
      await expect.element(separator).toHaveAttribute("aria-orientation", "horizontal");
      await expect.element(separator).toHaveAttribute("aria-valuenow", "40");
      await drag("Editor", 0.5, 0.95);
      await expect.element(separator).toHaveAttribute("aria-valuenow", "70");
      await drag("Editor", 0.5, 0.05);
      await expect.element(separator).toHaveAttribute("aria-valuenow", "20");
      // The other splitter keeps its own sizes.
      await expect.element(handle("Workspace")).toHaveAttribute("aria-valuenow", "40");
    });
  });
}
