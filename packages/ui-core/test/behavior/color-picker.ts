import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { COLOR_CALLS } from "../scenarios/color-picker.ts";
import { tab, wait } from "./helpers.ts";
// The field is a button named by the color and the label, as a Select's is by its option.
const trigger = (label: string) =>
  page.getByRole("button", { name: new RegExp(`^#[0-9A-F]{6} ${label}$`) });
/** Exactly these calls so far, and none that follows them. */
async function expectCalls(expected: string[]) {
  await expect.poll(() => [...COLOR_CALLS]).toEqual(expected);
  await wait(50);
  expect(COLOR_CALLS).toEqual(expected);
}
async function open(label: string) {
  COLOR_CALLS.length = 0;
  await trigger(label).click();
  const panel = page.getByRole("dialog", { name: label });
  const area = panel.getByRole("slider", { name: "Color area" });
  // The popup moves focus on its first frame. Start from that keyboard stop: what a test types
  // into the field before it goes to the area instead.
  await expect.element(area).toHaveFocus();
  return { panel, area, field: panel.getByRole("textbox", { name: "Hex color" }) };
}
export function describeColorPicker(mount: Mount) {
  describe("ColorPicker", () => {
    test("retains the chosen hue even when a controlled gray has zero saturation", async () => {
      await mount("color-picker");

      const { panel, area } = await open("Gray");
      const hue = panel.getByRole("slider", { name: "Hue", exact: true });
      await tab();
      await expect.element(hue).toHaveFocus();
      await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
      await expect.element(hue).toHaveAttribute("aria-valuenow", "10");
      await tab({ shift: true });
      await expect.element(area).toHaveFocus();
      await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
      await expect.element(hue).toHaveAttribute("aria-valuenow", "10");
    });
    test("normalizes swatches and hex input, restores invalid edits and submits sRGB", async () => {
      const form = () => document.getElementById("color-form") as HTMLFormElement;
      const value = () => new FormData(form()).get("accent");
      await mount("color-picker");

      const { panel, area, field } = await open("Accent");
      expect(value()).toBe("#AABBCC");
      await panel.getByRole("button", { name: "#33CC66" }).click();
      await expect.poll(value).toBe("#33CC66");
      await field.fill("#f90");
      await userEvent.keyboard("{Enter}");
      await expect.poll(value).toBe("#FF9900");
      await expect
        .element(page.getByRole("status", { name: "Committed" }))
        .toHaveTextContent("#FF9900");
      await field.fill("#fff000ff");
      await userEvent.keyboard("{Enter}");
      await expect.element(field).toHaveValue("#FF9900");
      (area.element() as HTMLElement).focus();
      await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
      await expect.poll(value).not.toBe("#FF9900");
      await userEvent.keyboard("{Escape}");
      await expect.element(panel).not.toBeInTheDocument();
      await expect.element(trigger("Accent")).toHaveFocus();
      form().reset();
      await expect.poll(value).toBe("#AABBCC");
    });
    test("a controlled picker commits the color it has just asked for", async () => {
      await mount("color-picker");

      const { panel, area } = await open("Brand");
      await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
      await expectCalls(["change #4774CC", "commit #4774CC"]);
      await panel.getByRole("button", { name: "#FF0000" }).click();
      await expectCalls(["change #4774CC", "commit #4774CC", "change #FF0000", "commit #FF0000"]);
      // Saturation is at its end: the step changes nothing and still ends an edit.
      (area.element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expectCalls([
        "change #4774CC",
        "commit #4774CC",
        "change #FF0000",
        "commit #FF0000",
        "commit #FF0000",
      ]);
      await expect.element(area).toHaveAttribute("aria-valuetext", "#FF0000");
    });
    test("the hex field commits a changed color once, on Enter or as it loses focus", async () => {
      await mount("color-picker");

      const { panel, field } = await open("Accent");
      await expect.element(field).toHaveValue("#AABBCC");
      await field.click();
      await tab({ shift: true });
      await expectCalls([]);
      await field.fill("#abc");
      await userEvent.keyboard("{Enter}");
      await expect.element(field).toHaveValue("#AABBCC");
      await expectCalls([]);
      await field.fill("#f90");
      await userEvent.keyboard("{Enter}");
      await expectCalls(["change #FF9900", "commit #FF9900"]);
      await expect.element(field).toHaveValue("#FF9900");
      await tab({ shift: true });
      await expectCalls(["change #FF9900", "commit #FF9900"]);
      // The field follows a color chosen elsewhere, and leaving it untouched keeps that color.
      await panel.getByRole("button", { name: "#33CC66" }).click();
      const chosen = ["change #FF9900", "commit #FF9900", "change #33CC66", "commit #33CC66"];
      await expectCalls(chosen);
      await expect.element(field).toHaveValue("#33CC66");
      await field.click();
      await tab({ shift: true });
      await expectCalls(chosen);
      await expect.element(field).toHaveValue("#33CC66");
      await field.fill("#00f");
      await tab({ shift: true });
      await expectCalls([...chosen, "change #0000FF", "commit #0000FF"]);
      await expect.element(field).toHaveValue("#0000FF");
      await field.fill("#12");
      await userEvent.keyboard("{Enter}");
      await expect.element(field).toHaveValue("#0000FF");
      await field.fill("#fff000ff");
      await tab({ shift: true });
      await expect.element(field).toHaveValue("#0000FF");
      await expectCalls([...chosen, "change #0000FF", "commit #0000FF"]);
    });
    test("Escape drops what was typed, and a press outside commits it", async () => {
      const value = () =>
        new FormData(document.getElementById("color-form") as HTMLFormElement).get("accent");
      await mount("color-picker");

      const { panel, field } = await open("Accent");
      await field.fill("#00f");
      await userEvent.keyboard("{Escape}");
      await expect.element(panel).not.toBeInTheDocument();
      await expectCalls([]);
      expect(value()).toBe("#AABBCC");
      await open("Accent");
      await expect.element(field).toHaveValue("#AABBCC");
      await field.fill("#0f0");
      await page.getByText("Accent", { exact: true }).click();
      await expect.element(panel).not.toBeInTheDocument();
      await expectCalls(["change #00FF00", "commit #00FF00"]);
      expect(value()).toBe("#00FF00");
    });
    test("a controlled hex edit is one change and one commit, taken or not", async () => {
      await mount("color-picker");

      const brand = await open("Brand");
      await brand.field.fill("#f90");
      await userEvent.keyboard("{Enter}");
      await expectCalls(["change #FF9900", "commit #FF9900"]);
      await expect.element(brand.field).toHaveValue("#FF9900");
      await userEvent.keyboard("{Escape}");
      await expect.element(trigger("Brand")).toHaveFocus();
      const fixed = await open("Fixed");
      await fixed.field.fill("#f90");
      await userEvent.keyboard("{Enter}");
      await expectCalls(["change #FF9900", "commit #FF9900"]);
      await expect.element(fixed.field).toHaveValue("#3366CC");
    });
    test("an error replaces the description, and either describes the field", async () => {
      await mount("color-picker");
      await expect.element(page.getByText("Pick a darker color")).toBeVisible();
      await expect.element(page.getByText("Shown in reports")).not.toBeInTheDocument();
      await expect.element(trigger("Status")).toHaveAccessibleDescription("Pick a darker color");
      await expect.element(trigger("Accent")).toHaveAccessibleDescription("Report color");
    });
    for (const dir of ["ltr", "rtl"]) {
      test(`the hue thumb is centered on its value when ${dir}`, async () => {
        const previous = document.documentElement.dir;
        document.documentElement.dir = dir;
        try {
          await mount("color-picker");
          const { panel } = await open("Accent");
          const hue = panel.getByRole("slider", { name: "Hue", exact: true }).element();
          const offset = () => {
            const thumb = hue.getBoundingClientRect();
            const track = (hue.parentElement as HTMLElement).getBoundingClientRect();
            const along = (track.width * Number(hue.getAttribute("aria-valuenow"))) / 360;
            const x = dir === "rtl" ? track.right - along : track.left + along;
            return Math.max(
              Math.abs(thumb.left + thumb.width / 2 - x),
              Math.abs(thumb.top + thumb.height / 2 - (track.top + track.height / 2)),
            );
          };
          expect(hue.getAttribute("aria-valuenow")).toBe("210");
          await expect.poll(offset).toBeLessThan(1);
        } finally {
          document.documentElement.dir = previous;
        }
      });
    }
    test("names its parts without words of its own", async () => {
      await mount("color-picker");
      // The input that carries the form's reset is not a field of the page.
      expect(page.getByRole("textbox").elements()).toHaveLength(0);
      const { area } = await open("Accent");
      await expect.element(area).toHaveAttribute("aria-valuetext", "#AABBCC");
      await expect.element(area).not.toHaveAttribute("aria-roledescription");
      await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
      await expect.poll(() => COLOR_CALLS.length).toBe(2);
      const hex = COLOR_CALLS[0]?.replace("change ", "") ?? "";
      await expect.element(area).toHaveAttribute("aria-valuetext", hex);
    });
  });
}
