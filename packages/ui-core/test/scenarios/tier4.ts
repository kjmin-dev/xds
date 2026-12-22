import type { FormWizardStep } from "../../src/form-wizard.ts";
import type { LightboxItem } from "../../src/lightbox.ts";
import type { MenubarMenu } from "../../src/menubar.ts";
import type { NativeSelectOption } from "../../src/native-select.ts";
import { builder } from "../../src/preview/model.ts";
import type { SortableListItem } from "../../src/sortable-list.ts";
import type { TourStep } from "../../src/tour.ts";

type State = {
  drawerOpen: boolean;
  wizardStep: number;
  wizardCompleted: boolean;
  lightboxOpen: boolean;
  lightboxIndex: number;
  selectedMenu: string;
  role: string;
  order: readonly string[];
  tourOpen: boolean;
  tourStep: number;
  tourCompleted: boolean;
};

const { ui, el, screen } = builder<State>();

const WIZARD_STEPS: readonly FormWizardStep[] = [
  { id: "s1", title: "Basics" },
  { id: "s2", title: "Confirm" },
];

const LIGHTBOX_ITEMS: readonly LightboxItem[] = [
  { id: "i1", alt: "First photo", caption: "Caption 1" },
  { id: "i2", alt: "Second photo", caption: "Caption 2" },
];

const MENUS: readonly MenubarMenu[] = [
  {
    id: "file",
    label: "File",
    items: [{ id: "save", label: "Save", shortcut: "⌘S" }],
  },
  {
    id: "edit",
    label: "Edit",
    items: [{ id: "copy", label: "Copy" }],
  },
];

const ROLE_OPTIONS: readonly NativeSelectOption[] = [
  { value: "admin", label: "Admin" },
  { value: "member", label: "Member" },
];

const SORTABLE_BY_ID: Record<string, SortableListItem> = {
  alpha: { id: "alpha", label: "Alpha" },
  beta: { id: "beta", label: "Beta" },
};

const TOUR_STEPS: readonly TourStep[] = [
  { id: "t1", title: "Welcome", description: "First tour step." },
  { id: "t2", title: "Done", description: "Final tour step." },
];

export function tier4() {
  return screen(
    {
      drawerOpen: false,
      wizardStep: 0,
      wizardCompleted: false,
      lightboxOpen: false,
      lightboxIndex: 0,
      selectedMenu: "",
      role: "admin",
      order: ["alpha", "beta"],
      tourOpen: true,
      tourStep: 0,
      tourCompleted: false,
    },
    el(
      "div",
      {},
      ui.AppShell(
        {
          title: "Shell Title",
          drawerOpen: (s) => s.drawerOpen,
          drawer: el("div", {}, "Drawer content"),
          onDrawerOpenChange: (_, drawerOpen) => ({ drawerOpen }),
        },
        ui.Stack(
          { layout: "vertical", gap: "sm" },
          ui.AspectRatio({ ratio: "16:9" }, el("div", {}, "Media box")),
          ui.ScrollArea({ label: "Log viewport", maxHeight: 80 }, el("div", {}, "Scroll body")),
        ),
      ),
      ui.FormWizard(
        {
          label: "Setup wizard",
          steps: WIZARD_STEPS,
          currentStep: (s) => s.wizardStep,
          onStepChange: (_, wizardStep) => ({ wizardStep }),
          onComplete: () => ({ wizardCompleted: true }),
        },
        el("div", {}, "Wizard body"),
      ),
      ui.Menubar({
        label: "App menubar",
        menus: MENUS,
        onSelect: (_, selectedMenu) => ({ selectedMenu }),
      }),
      ui.NativeSelect({
        label: "Role",
        options: ROLE_OPTIONS,
        value: (s) => s.role,
        onChange: (_, role) => ({ role }),
      }),
      ui.SortableList({
        label: "Priority",
        items: (s) =>
          s.order
            .map((id) => SORTABLE_BY_ID[id])
            .filter((item): item is SortableListItem => item !== undefined),
        onReorder: (_, order) => ({ order }),
      }),
      ui.Spoiler({ label: "Details", maxLines: 2 }, el("p", {}, "Long hidden text.")),
      ui.Toolbar(
        { label: "Editor tools", orientation: "horizontal" },
        ui.Button({ size: "sm", variant: "ghost" }, "Cut"),
        ui.Button({ size: "sm", variant: "ghost" }, "Paste"),
      ),
      ui.Button({ onPress: () => ({ lightboxOpen: true }) }, "Launch lightbox"),
      ui.Lightbox({
        open: (s) => s.lightboxOpen,
        items: LIGHTBOX_ITEMS,
        index: (s) => s.lightboxIndex,
        onIndexChange: (_, lightboxIndex) => ({ lightboxIndex }),
        onOpenChange: (_, lightboxOpen) => ({ lightboxOpen }),
      }),
      ui.Tour({
        open: (s) => s.tourOpen,
        steps: TOUR_STEPS,
        currentStep: (s) => s.tourStep,
        onStepChange: (_, tourStep) => ({ tourStep }),
        onOpenChange: (_, tourOpen) => ({ tourOpen }),
        onComplete: () => ({ tourCompleted: true }),
      }),
      el("output", { "aria-label": "Wizard done" }, (s) => String(s.wizardCompleted)),
      el("output", { "aria-label": "Menu selected" }, (s) => s.selectedMenu),
      el("output", { "aria-label": "Role selected" }, (s) => s.role),
      el("output", { "aria-label": "List order" }, (s) => s.order.join(",")),
      el("output", { "aria-label": "Tour done" }, (s) => String(s.tourCompleted)),
    ),
  );
}
