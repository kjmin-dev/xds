import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeTier4(mount: Mount) {
  describe("Tier 4 Layout & Modality primitives", () => {
    test("FormWizard advances through steps and completes", async () => {
      await mount("tier4");
      const wizard = page.getByRole("region", { name: "Setup wizard" });
      await expect.element(wizard.getByRole("status")).toHaveTextContent("Step 1 of 2");
      await wizard.getByRole("button", { name: "Next" }).click();
      await expect.element(wizard.getByRole("status")).toHaveTextContent("Step 2 of 2");
      await wizard.getByRole("button", { name: "Complete" }).click();
      await expect
        .element(page.getByRole("status", { name: "Wizard done" }))
        .toHaveTextContent("true");
    });

    test("Menubar opens menu and selects item", async () => {
      await mount("tier4");
      const fileTrigger = page.getByRole("menuitem", { name: "File" });
      await fileTrigger.click();
      await expect.element(fileTrigger).toHaveAttribute("aria-expanded", "true");
      await page.getByRole("menuitem", { name: /Save/ }).click();
      await expect
        .element(page.getByRole("status", { name: "Menu selected" }))
        .toHaveTextContent("save");
    });

    test("NativeSelect updates value on selection", async () => {
      await mount("tier4");
      const select = page.getByRole("combobox", { name: "Role" });
      await select.selectOptions("member");
      await expect
        .element(page.getByRole("status", { name: "Role selected" }))
        .toHaveTextContent("member");
    });

    test("SortableList reorders items with move buttons", async () => {
      await mount("tier4");
      await page.getByRole("button", { name: "Move down Alpha" }).click();
      await expect
        .element(page.getByRole("status", { name: "List order" }))
        .toHaveTextContent("beta,alpha");
    });

    test("Spoiler toggles expanded state", async () => {
      await mount("tier4");
      const toggle = page.getByRole("button", { name: "Show more" });
      await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
      await toggle.click();
      const collapse = page.getByRole("button", { name: "Show less" });
      await expect.element(collapse).toHaveAttribute("aria-expanded", "true");
    });

    test("Toolbar moves focus with arrow keys", async () => {
      await mount("tier4");
      const cut = page.getByRole("button", { name: "Cut" });
      const paste = page.getByRole("button", { name: "Paste" });
      await cut.click();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(paste).toHaveFocus();
    });

    test("Lightbox navigates items, toggles zoom, and closes", async () => {
      await mount("tier4");
      await page.getByRole("button", { name: "Launch lightbox" }).click();
      const dialog = page.getByRole("dialog", { name: "First photo" });
      await expect.element(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Zoom" }).click();
      await expect
        .element(dialog.getByRole("button", { name: "Zoom" }))
        .toHaveAttribute("aria-pressed", "true");
      await dialog.getByRole("button", { name: "Next slide" }).click();
      await expect.element(page.getByRole("dialog", { name: "Second photo" })).toBeVisible();
      await page.getByRole("button", { name: "Close" }).click();
      await expect
        .element(page.getByRole("dialog", { name: "Second photo" }))
        .not.toBeInTheDocument();
    });

    test("Tour advances steps and finishes", async () => {
      await mount("tier4");
      const dialog = page.getByRole("dialog", { name: "Welcome" });
      await expect.element(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Next" }).click();
      const step2 = page.getByRole("dialog", { name: "Done" });
      await expect.element(step2).toBeVisible();
      await step2.getByRole("button", { name: "Finish" }).click();
      await expect
        .element(page.getByRole("status", { name: "Tour done" }))
        .toHaveTextContent("true");
    });
  });
}
