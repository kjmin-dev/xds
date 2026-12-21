import type { FormWizardStep } from "../../form-wizard.ts";
import type { LightboxItem } from "../../lightbox.ts";
import type { MenubarMenu } from "../../menubar.ts";
import type { NativeSelectOption } from "../../native-select.ts";
import type { SortableListItem } from "../../sortable-list.ts";
import type { TourStep } from "../../tour.ts";
import { el, keep, ui } from "../kit.ts";

const WIZARD_STEPS: readonly FormWizardStep[] = [
  { id: "account", title: "Account", description: "Choose workspace name and region." },
  { id: "team", title: "Team", description: "Invite collaborators and assign roles." },
  { id: "review", title: "Review", description: "Confirm settings before launch." },
];

const LIGHTBOX_ITEMS: readonly LightboxItem[] = [
  { id: "img-1", alt: "Workspace overview", caption: "Primary workspace layout" },
  { id: "img-2", alt: "Token matrix", caption: "Semantic light and dark tokens" },
];

const MENUBAR_MENUS: readonly MenubarMenu[] = [
  {
    id: "file",
    label: "File",
    items: [
      { id: "new", label: "New project", shortcut: "⌘N" },
      { id: "open", label: "Open…", shortcut: "⌘O" },
      { id: "sep-1", label: "", separator: true },
      { id: "delete", label: "Delete", danger: true },
    ],
  },
  {
    id: "edit",
    label: "Edit",
    items: [
      { id: "undo", label: "Undo", shortcut: "⌘Z" },
      { id: "redo", label: "Redo", shortcut: "⇧⌘Z" },
    ],
  },
];

const ROLE_OPTIONS: readonly NativeSelectOption[] = [
  { value: "owner", label: "Owner" },
  { value: "editor", label: "Editor" },
  { value: "viewer", label: "Viewer" },
];

const SORTABLE_MAP: Record<string, SortableListItem> = {
  tokens: { id: "tokens", label: "Design tokens", description: "Single source of truth" },
  primitives: { id: "primitives", label: "Web primitives", description: "Shared behavior and CSS" },
  preview: { id: "preview", label: "Design preview", description: "Visual parity checks" },
};

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "t1",
    title: "Inspect tokens",
    description: "Every color, spacing, and typography value flows from design/tokens.",
  },
  {
    id: "t2",
    title: "Verify parity",
    description: "Run behavior tests and visual preview diffs across every framework.",
  },
];

export const tier4 = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-6" },
    ui.Stack(
      { layout: "horizontal", gap: "sm", align: "center", wrap: true },
      ui.Badge({ tone: "accent" }, "Stack horizontal"),
      ui.Badge({ tone: "neutral" }, "gap: sm"),
      ui.Badge({ tone: "success" }, "wrap: true"),
    ),
    el(
      "div",
      { class: "max-w-xs" },
      ui.AspectRatio(
        { ratio: "16:9" },
        el(
          "div",
          {
            class:
              "flex h-full w-full items-center justify-center bg-acme-background-subtle text-acme-detail text-acme-text-secondary",
          },
          "16:9 AspectRatio",
        ),
      ),
    ),
    ui.AppShell(
      {
        title: "Acme Studio",
        topBar: ui.Button({ size: "sm", variant: "ghost", onPress: keep }, "Settings"),
        sidebar: ui.Text({ variant: "detail", tone: "secondary" }, "Sidebar nav"),
        tabBar: ui.Text({ variant: "detail", tone: "secondary" }, "Tab bar"),
      },
      ui.Text({ variant: "body" }, "Main workspace content inside AppShell."),
    ),
    ui.Menubar({ label: "Application menu", menus: MENUBAR_MENUS, onSelect: keep }),
    ui.Toolbar(
      { label: "Formatting actions", orientation: "horizontal" },
      ui.Button({ size: "sm", variant: "ghost", onPress: keep }, "Bold"),
      ui.Button({ size: "sm", variant: "ghost", onPress: keep }, "Italic"),
      ui.Button({ size: "sm", variant: "ghost", onPress: keep }, "Code"),
    ),
    ui.NativeSelect({
      label: "Member role",
      options: ROLE_OPTIONS,
      value: ({ nativeRole }) => nativeRole,
      onChange: (_, nativeRole) => ({ nativeRole }),
    }),
    ui.ScrollArea(
      { label: "Release notes", maxHeight: 96, fadeEdges: true },
      ui.Stack(
        { layout: "vertical", gap: "xs" },
        ui.Text({ variant: "detail" }, "1. Added semantic tokens for Tier 4 components."),
        ui.Text({ variant: "detail" }, "2. Implemented parity across React, Solid, Vue, Svelte."),
        ui.Text({ variant: "detail" }, "3. Verified keyboard focus and ARIA semantics."),
        ui.Text({ variant: "detail" }, "4. Checked light, dark, and high-contrast modes."),
      ),
    ),
    ui.Spoiler(
      { label: "License summary", maxLines: 2 },
      ui.Text(
        { variant: "body" },
        "Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and sell copies.",
      ),
    ),
    ui.SortableList({
      label: "Build pipeline",
      items: ({ sortableOrder }) =>
        sortableOrder
          .map((id) => SORTABLE_MAP[id])
          .filter((item): item is SortableListItem => item !== undefined),
      onReorder: (_, sortableOrder) => ({ sortableOrder }),
    }),
    ui.FormWizard(
      {
        label: "Workspace setup",
        steps: WIZARD_STEPS,
        currentStep: ({ wizardStep }) => wizardStep,
        summary: "All settings can be changed later in workspace preferences.",
        onStepChange: (_, wizardStep) => ({ wizardStep }),
        onComplete: () => ({ wizardStep: 0 }),
      },
      ui.Text({ variant: "body" }, "Configure step options before continuing."),
    ),
    ui.Stack(
      { layout: "horizontal", gap: "sm" },
      ui.Button({ size: "sm", onPress: () => ({ lightboxOpen: true }) }, "Open lightbox"),
      ui.Button(
        { size: "sm", variant: "secondary", onPress: () => ({ tourOpen: true, tourStep: 0 }) },
        "Start tour",
      ),
    ),
    ui.Lightbox({
      open: ({ lightboxOpen }) => lightboxOpen,
      items: LIGHTBOX_ITEMS,
      index: ({ lightboxIndex }) => lightboxIndex,
      onIndexChange: (_, lightboxIndex) => ({ lightboxIndex }),
      onOpenChange: (_, lightboxOpen) => ({ lightboxOpen }),
    }),
    ui.Tour({
      open: ({ tourOpen }) => tourOpen,
      steps: TOUR_STEPS,
      currentStep: ({ tourStep }) => tourStep,
      onStepChange: (_, tourStep) => ({ tourStep }),
      onOpenChange: (_, tourOpen) => ({ tourOpen }),
      onComplete: () => ({ tourOpen: false, tourStep: 0 }),
    }),
  ),
];
