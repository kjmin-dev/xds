import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { KEPT } from "../scenarios/controlled.ts";
import { selectField, sliderValue } from "./helpers.ts";

export function describeUncontrolled(mount: Mount) {
  describe("Uncontrolled", () => {
    test("a control given no value keeps its own, from its default, and reports each change", async () => {
      await mount("uncontrolled");
      const changed = async (text: string) => {
        await expect.element(page.getByText(text)).toBeVisible();
      };
      const title = page.getByRole("textbox", { name: "Title" });
      await expect.element(title).toHaveValue(KEPT);
      await title.click();
      await userEvent.keyboard(" v2");
      await expect.element(title).toHaveValue(`${KEPT} v2`);
      await changed(`Title: ${KEPT} v2`);
      await expect.element(page.getByRole("searchbox", { name: "Find" })).toHaveValue("maps");

      const subscribe = page.getByRole("checkbox", { name: "Subscribe" });
      await expect.element(subscribe).toBeChecked();
      await page.getByText("Subscribe").click();
      await expect.element(subscribe).not.toBeChecked();
      await changed("Subscribe: false");
      const dark = page.getByRole("switch", { name: "Dark mode" });
      await expect.element(dark).not.toBeChecked();
      await page.getByText("Dark mode").click();
      await expect.element(dark).toBeChecked();

      await expect.element(page.getByRole("radio", { name: "Express" })).toBeChecked();
      await page.getByText("Standard", { exact: true }).click();
      await expect.element(page.getByRole("radio", { name: "Standard" })).toBeChecked();
      await changed("Delivery: standard");
      await expect.element(page.getByRole("radio", { name: "Medium" }).first()).toBeChecked();
      await page.getByText("Large").first().click();
      await expect.element(page.getByRole("radio", { name: "Large" }).first()).toBeChecked();

      const activity = page.getByRole("tab", { name: "Activity" });
      await expect.element(activity).toHaveAttribute("aria-selected", "true");
      await page.getByRole("tab", { name: "Members" }).click();
      await expect
        .element(page.getByRole("tab", { name: "Members" }))
        .toHaveAttribute("aria-selected", "true");

      const plan = selectField("Plan");
      await expect.element(plan).toHaveTextContent("Team");
      await plan.click();
      await page.getByRole("option", { name: "Business", exact: true }).click();
      await expect.element(plan).toHaveTextContent("Business");
      await changed("Plan: business");
      // Wait for Select's close focus restoration to finish before moving focus to the slider.
      await expect.element(plan).toHaveFocus();

      const volume = page.getByRole("slider", { name: "Volume" });
      expect(sliderValue(volume)).toBe("30");
      volume.element().focus();
      await expect.element(volume).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(volume)).toBe("31");
    });

    test("a control given a value of undefined is controlled, and shows nothing chosen", async () => {
      await mount("uncontrolled");
      const fit = page.getByRole("radiogroup", { name: "Fit" });
      await fit.getByText("Small").click();
      await expect.element(fit.getByRole("radio", { name: "Small" })).not.toBeChecked();
    });

    test("a form's reset puts a control that keeps its own back to its default", async () => {
      await mount("uncontrolled");
      const title = page.getByRole("textbox", { name: "Title" });
      await title.click();
      await userEvent.keyboard(" v2");
      const subscribe = page.getByRole("checkbox", { name: "Subscribe" });
      await page.getByText("Subscribe").click();
      await expect.element(subscribe).not.toBeChecked();
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(title).toHaveValue(KEPT);
      await expect.element(subscribe).toBeChecked();
      // What the control keeps follows the reset: the next change starts from the default.
      await title.click();
      await userEvent.keyboard("{End}!");
      await expect.element(title).toHaveValue(`${KEPT}!`);
    });

    test("a control with no name is not submitted, and still follows its form's reset", async () => {
      await mount("uncontrolled");
      const express = page.getByRole("radio", { name: "Express" });
      const form = express.element().closest("form");
      if (!form) throw new Error("the radios are not in a form");
      const names = [...new Set(new FormData(form).keys())];
      expect(names).toEqual(["plan", "topics", "launch"]);
      // They are one group for the arrow keys all the same.
      express.element().focus();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(express).not.toBeChecked();
      const size = page.getByRole("radiogroup", { name: "Size" });
      await size.getByText("Large").click();
      await expect.element(size.getByRole("radio", { name: "Large" })).toBeChecked();
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(express).toBeChecked();
      // It chooses a view, which the reset of what was entered leaves alone.
      await expect.element(size.getByRole("radio", { name: "Large" })).toBeChecked();
    });

    test("a form's reset puts back the tags and the moment it submits", async () => {
      await mount("uncontrolled");
      const topics = page.getByRole("textbox", { name: "Topics" });
      const form = topics.element().closest("form");
      if (!form) throw new Error("the tags are not in a form");
      const submitted = () => {
        const data = new FormData(form);
        return [...data.getAll("topics"), data.get("launch")];
      };
      expect(submitted()).toEqual(["news", "2026-03-10T09:30"]);
      await topics.click();
      await userEvent.keyboard("maps{Enter}half");
      // What is not a tag yet is not submitted.
      await expect.poll(submitted).toEqual(["news", "maps", "2026-03-10T09:30"]);
      const time = page
        .getByRole("group", { name: "Launch" })
        .getByRole("button", { name: /9:30/ });
      await time.click();
      await page.getByRole("option", { name: /^10:30 AM/ }).click();
      await expect.poll(submitted).toEqual(["news", "maps", "2026-03-10T10:30"]);
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.poll(submitted).toEqual(["news", "2026-03-10T09:30"]);
    });

    test("a select submits its choice, and after a reset its default again", async () => {
      await mount("uncontrolled");
      const plan = selectField("Plan");
      await expect.element(plan).toHaveTextContent("Team");
      const form = plan.element().closest("form");
      if (!form) throw new Error("the select is not in a form");
      const submitted = () => new FormData(form).get("plan");
      expect(submitted()).toBe("team");
      await plan.click();
      await page.getByRole("option", { name: "Business", exact: true }).click();
      await expect.element(plan).toHaveTextContent("Business");
      await expect.poll(submitted).toBe("business");
      await page.getByRole("button", { name: "Reset" }).click();
      // The form puts its own select back to what the page was written with, which is not the
      // default in every library; what is submitted is what the field shows all the same.
      await expect.element(plan).toHaveTextContent("Team");
      await expect.poll(submitted).toBe("team");
    });
  });
}
