import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCustomVariants(mount: Mount) {
  describe("Custom button variants", () => {
    test("applies custom variant appearance, theme switching, states, and preserves interaction semantics", async () => {
      await mount("custom-variants");
      const upgrade = page.getByRole("button", { name: "Upgrade" }).element() as HTMLButtonElement;
      expect(upgrade.className).toContain("acme-button--custom");
      expect(upgrade.dataset.variant).toBe("promotion");
      expect(upgrade.dataset.baseVariant).toBe("primary");
      expect(upgrade.dataset.holdable).toBeUndefined();

      // Light mode resolves #b45309 -> rgb(180, 83, 9) and white text.
      document.documentElement.dataset.theme = "light";
      await expect
        .poll(() => getComputedStyle(upgrade).backgroundColor, { timeout: 3000 })
        .toBe("rgb(180, 83, 9)");
      await expect
        .poll(() => getComputedStyle(upgrade).color, { timeout: 3000 })
        .toBe("rgb(255, 255, 255)");

      // Switching to dark mode dynamically resolves #fbbf24 -> rgb(251, 191, 36) and #18181c text.
      document.documentElement.dataset.theme = "dark";
      await expect
        .poll(() => getComputedStyle(upgrade).backgroundColor, { timeout: 3000 })
        .toBe("rgb(251, 191, 36)");
      await expect
        .poll(() => getComputedStyle(upgrade).color, { timeout: 3000 })
        .toBe("rgb(24, 24, 28)");
      delete document.documentElement.dataset.theme;

      // Press and keyboard activation still work identically to built-in buttons.
      const clicks = () => document.getElementById("custom-variant-clicks")?.textContent;
      await userEvent.click(upgrade);
      expect(clicks()).toBe("1");
      upgrade.focus();
      await userEvent.keyboard("{Enter}");
      expect(clicks()).toBe("2");

      // IconButton custom variant works identically.
      const iconBtn = page.getByRole("button", { name: "Promote icon" }).element();
      expect(iconBtn.className).toContain("acme-icon-button");
      expect(iconBtn.className).toContain("acme-button--custom");
      expect(iconBtn.getAttribute("data-variant")).toBe("promotion");
      await userEvent.click(iconBtn);
      expect(clicks()).toBe("3");

      // Disabled custom variant recolors and ignores presses; transparent disabled stays transparent.
      const promoDisabled = page
        .getByRole("button", { name: "Promo disabled" })
        .element() as HTMLButtonElement;
      expect(promoDisabled.disabled).toBe(true);
      expect(getComputedStyle(promoDisabled).backgroundColor).not.toBe("rgb(180, 83, 9)");

      const ghostDangerDisabled = page
        .getByRole("button", { name: "Ghost danger disabled" })
        .element() as HTMLButtonElement;
      expect(ghostDangerDisabled.disabled).toBe(true);
      expect(getComputedStyle(ghostDangerDisabled).backgroundColor).toBe("rgba(0, 0, 0, 0)");

      // Loading keeps variant look, sets aria-busy/aria-disabled/data-pending, and blocks clicks.
      const promoLoading = page
        .getByRole("button", { name: "Promo loading" })
        .element() as HTMLButtonElement;
      expect(promoLoading.getAttribute("aria-busy")).toBe("true");
      expect(promoLoading.getAttribute("aria-disabled")).toBe("true");
      expect(promoLoading.hasAttribute("data-pending")).toBe(true);
      expect(promoLoading.disabled).toBe(false);
      document.documentElement.dataset.theme = "light";
      await expect
        .poll(() => getComputedStyle(promoLoading).backgroundColor)
        .toBe("rgb(180, 83, 9)");
      delete document.documentElement.dataset.theme;
      promoLoading.focus();
      await userEvent.keyboard("{Enter}");
      expect(clicks()).toBe("3");
    });

    test("handles selected state inheritance and border reservation without layout shift", async () => {
      await mount("custom-variants");
      const deleteToggle = page
        .getByRole("button", { name: "Delete toggle" })
        .element() as HTMLButtonElement;
      expect(deleteToggle.dataset.holdable).toBe("");
      expect(deleteToggle.dataset.reserveBorder).toBe("");
      expect(deleteToggle.getAttribute("aria-pressed")).toBe("false");
      const offsetWidthBefore = deleteToggle.offsetWidth;
      const widthBefore = deleteToggle.getBoundingClientRect().width;
      expect(getComputedStyle(deleteToggle).backgroundColor).toBe("rgba(0, 0, 0, 0)");

      await userEvent.click(deleteToggle);
      expect(deleteToggle.getAttribute("aria-pressed")).toBe("true");
      await expect
        .poll(() => getComputedStyle(deleteToggle).backgroundColor)
        .not.toBe("rgba(0, 0, 0, 0)");
      expect(deleteToggle.offsetWidth).toBe(offsetWidthBefore);
      // Wait for the :active press-scale transition to settle before comparing bounding rects.
      await expect
        .poll(() => Math.abs(deleteToggle.getBoundingClientRect().width - widthBefore))
        .toBeLessThan(0.5);

      // Variant extending primary keeps rest appearance when selected while reporting aria-pressed.
      // Activate via keyboard so a lingering mouse pointer does not keep :hover active in WebKit.
      const promoToggle = page
        .getByRole("button", { name: "Promo toggle" })
        .element() as HTMLButtonElement;
      document.documentElement.dataset.theme = "light";
      expect(promoToggle.getAttribute("aria-pressed")).toBe("false");
      promoToggle.focus();
      await userEvent.keyboard("{Enter}");
      expect(promoToggle.getAttribute("aria-pressed")).toBe("true");
      await expect
        .poll(() => getComputedStyle(promoToggle).backgroundColor)
        .toBe("rgb(180, 83, 9)");
      delete document.documentElement.dataset.theme;
    });

    test("applies custom variants via Defaults while keeping explicit props and internal parts intact", async () => {
      await mount("custom-variants");
      const defaultPromo = page.getByRole("button", { name: "Default promo" }).element();
      expect(defaultPromo.className).toContain("acme-button--custom");
      expect(defaultPromo.getAttribute("data-variant")).toBe("promotion");

      const explicitPrimary = page.getByRole("button", { name: "Explicit primary" }).element();
      expect(explicitPrimary.className).toContain("acme-button--primary");
      expect(explicitPrimary.getAttribute("data-variant")).toBeNull();

      const defaultIcon = page.getByRole("button", { name: "Default icon" }).element();
      expect(defaultIcon.className).toContain("acme-button--custom");
      expect(defaultIcon.getAttribute("data-variant")).toBe("ghost-danger");

      // Banner's internal action and dismiss controls keep their explicit built-in variants.
      const bannerRetry = page.getByRole("button", { name: "Banner retry" }).element();
      expect(bannerRetry.className).toContain("acme-button--secondary");
      expect(bannerRetry.getAttribute("data-variant")).toBeNull();

      const dismiss = page.getByRole("button", { name: "Dismiss" }).element();
      expect(dismiss.className).toContain("acme-button--ghost");
      expect(dismiss.getAttribute("data-variant")).toBeNull();
    });

    test("applies custom Badge and Banner tones directly and via Defaults while preserving ARIA roles", async () => {
      await mount("custom-variants");
      const badge = page.getByText("Beta badge").element();
      expect(badge.getAttribute("data-tone")).toBe("beta");
      expect(badge.getAttribute("data-base-tone")).toBe("accent");
      document.documentElement.dataset.theme = "light";
      await expect.poll(() => getComputedStyle(badge).backgroundColor).toBe("rgb(238, 242, 255)");
      await expect.poll(() => getComputedStyle(badge).color).toBe("rgb(55, 48, 163)");

      const banner = page.getByText("Announcement body").element().closest(".acme-banner");
      if (!banner) throw new Error("expected custom announcement banner");
      expect(banner.getAttribute("data-tone")).toBe("announcement");
      expect(banner.getAttribute("data-base-tone")).toBe("warning");
      expect(banner.getAttribute("role")).toBe("alert");
      await expect.poll(() => getComputedStyle(banner).backgroundColor).toBe("rgb(239, 246, 255)");
      delete document.documentElement.dataset.theme;

      const defaultBadge = page.getByText("Default beta badge").element();
      expect(defaultBadge.getAttribute("data-tone")).toBe("beta");
      const defaultBanner = page
        .getByText("Default announcement body")
        .element()
        .closest(".acme-banner");
      if (!defaultBanner) throw new Error("expected default announcement banner");
      expect(defaultBanner.getAttribute("data-tone")).toBe("announcement");
      expect(defaultBanner.getAttribute("role")).toBe("alert");

      const eyebrow = page.getByText("Eyebrow text").element();
      expect(eyebrow.getAttribute("data-acme-text-variant")).toBe("eyebrow");
      document.documentElement.dataset.theme = "light";
      await expect.poll(() => getComputedStyle(eyebrow).color).toBe("rgb(55, 48, 163)");
      await expect.poll(() => getComputedStyle(eyebrow).fontSize).toBe("12px");
      await expect.poll(() => getComputedStyle(eyebrow).fontWeight).toBe("600");
      await expect.poll(() => getComputedStyle(eyebrow).letterSpacing).toBe("0.8px");

      const eyebrowDanger = page.getByText("Eyebrow danger text").element();
      expect(eyebrowDanger.getAttribute("data-acme-text-variant")).toBe("eyebrow");
      await expect.poll(() => getComputedStyle(eyebrowDanger).color).not.toBe("rgb(55, 48, 163)");
      delete document.documentElement.dataset.theme;

      const defaultEyebrow = page.getByText("Default eyebrow text").element();
      expect(defaultEyebrow.getAttribute("data-acme-text-variant")).toBe("eyebrow");
    });

    test("applies custom Card, Chip, and Tooltip variants directly and via Defaults", async () => {
      await mount("custom-variants");
      const card = page
        .getByRole("button", { name: /Featured card/ })
        .element() as HTMLButtonElement;
      expect(card.className).toContain("acme-card--custom");
      expect(card.dataset.variant).toBe("featured");
      expect(card.dataset.baseVariant).toBe("standard");
      card.scrollIntoView({ block: "center" });
      document.documentElement.dataset.theme = "light";
      await expect
        .poll(() => getComputedStyle(card).backgroundColor, { timeout: 3000 })
        .toBe("rgb(248, 250, 252)");
      document.documentElement.dataset.theme = "dark";
      await expect
        .poll(() => getComputedStyle(card).backgroundColor, { timeout: 3000 })
        .toBe("rgb(30, 27, 46)");
      delete document.documentElement.dataset.theme;

      await userEvent.click(card);
      expect(card.getAttribute("aria-pressed")).toBe("true");
      expect(card.className).toContain("acme-card--selected");

      const defaultCard = page.getByText("Default featured card").element().closest(".acme-card");
      if (!defaultCard) throw new Error("expected default featured card");
      expect(defaultCard.className).toContain("acme-card--custom");
      expect(defaultCard.getAttribute("data-variant")).toBe("featured");

      const chip = page
        .getByRole("button", { name: "Accent filter" })
        .element() as HTMLButtonElement;
      expect(chip.className).toContain("acme-chip--custom");
      expect(chip.dataset.variant).toBe("filter-accent");
      expect(chip.dataset.baseVariant).toBe("standard");
      document.documentElement.dataset.theme = "light";
      await expect.poll(() => getComputedStyle(chip).backgroundColor).toBe("rgb(238, 242, 255)");
      await expect.poll(() => getComputedStyle(chip).color).toBe("rgb(49, 46, 129)");
      delete document.documentElement.dataset.theme;

      await userEvent.click(chip);
      expect(chip.getAttribute("aria-pressed")).toBe("true");

      const disabledChip = page
        .getByRole("button", { name: "Accent filter disabled" })
        .element() as HTMLButtonElement;
      expect(disabledChip.disabled).toBe(true);
      expect(disabledChip.className).toContain("acme-chip--custom");

      const defaultChip = page.getByRole("button", { name: "Default accent chip" }).element();
      expect(defaultChip.className).toContain("acme-chip--custom");
      expect(defaultChip.getAttribute("data-variant")).toBe("filter-accent");

      // Tab from the active chip onto the custom tooltip trigger so keyboard modality opens it immediately.
      const tipTrigger = page.getByRole("button", { name: "Custom tip trigger" });
      document.documentElement.dataset.theme = "light";
      await userEvent.keyboard("{Tab}");
      await expect.element(tipTrigger).toHaveFocus();
      const tip = page.getByRole("tooltip", { name: "Surface tip" });
      await expect.element(tip).toBeVisible();
      const tipEl = tip.element();
      expect(tipEl.className).toContain("acme-tooltip--custom");
      expect(tipEl.getAttribute("data-variant")).toBe("surface");
      expect(tipEl.getAttribute("data-base-variant")).toBe("standard");
      await expect.poll(() => getComputedStyle(tipEl).backgroundColor).toBe("rgb(248, 250, 252)");
      await expect.poll(() => getComputedStyle(tipEl).color).toBe("rgb(15, 23, 42)");
      await userEvent.keyboard("{Escape}");

      const defaultTipTrigger = page.getByRole("button", { name: "Default tip trigger" });
      (defaultChip as HTMLButtonElement).focus();
      await userEvent.keyboard("{Tab}");
      await expect.element(defaultTipTrigger).toHaveFocus();
      const defaultTip = page.getByRole("tooltip", { name: "Default surface tip" });
      await expect.element(defaultTip).toBeVisible();
      expect(defaultTip.element().getAttribute("data-variant")).toBe("surface");
      delete document.documentElement.dataset.theme;
    });
  });
}
