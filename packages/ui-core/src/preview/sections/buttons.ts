import {
  arrowRight,
  bell,
  bookmark,
  chevronDown,
  download,
  ellipsis,
  heart,
  pin,
  plus,
  search,
  settings,
  share2,
  star,
  upload,
} from "@acme/tokens/icons";
import type { ButtonVariant, ControlSize, CustomButtonVariant } from "../../button.ts";
import type { CustomTooltipVariant } from "../../tooltip.ts";
import { el, row, toggle, ui } from "../kit.ts";
import type { Overlay } from "../page.ts";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];

const SIZES: ControlSize[] = ["sm", "md", "lg"];

const tooltips = (extraTooltipVariants: readonly CustomTooltipVariant[] = []) =>
  row(
    "tooltip",
    el(
      "span",
      { class: "flex" },
      ui.Tooltip(
        { label: "Search", shortcut: "⌘K" },
        ui.IconButton({ icon: search, label: "Search" }),
      ),
    ),
    ui.Tooltip(
      { label: "Share", placement: "bottom" },
      ui.IconButton({ icon: share2, label: "Share", variant: "secondary" }),
    ),
    ui.Tooltip({ label: "Export as a spreadsheet" }, ui.Button({ iconStart: download }, "Export")),
    ...extraTooltipVariants.map((variant) =>
      ui.Tooltip(
        { variant, label: variant.name },
        ui.Button({ variant: "secondary", size: "sm" }, variant.name),
      ),
    ),
    ui.Text(
      { variant: "detail", tone: "secondary", as: "span" },
      "Rest the pointer on a control, or focus it with the keyboard.",
    ),
  );

// With `?open=tooltip` the tooltip row comes first, so that its tooltip is at the top of the page.
export const buttons = (
  open: Overlay | undefined,
  extraVariants: readonly CustomButtonVariant[] = [],
  extraTooltipVariants: readonly CustomTooltipVariant[] = [],
) => [
  ...(open === "tooltip" ? [tooltips(extraTooltipVariants)] : []),
  ...VARIANTS.map((variant) =>
    row(
      variant,
      ...SIZES.map((size) => ui.Button({ variant, size }, "Save")),
      ui.Button({ variant, disabled: true }, "Disabled"),
      ui.Button({ variant, loading: true }, "Saving"),
    ),
  ),
  ...extraVariants.map((variant) =>
    row(
      variant.name,
      ...SIZES.map((size) => ui.Button({ variant, size }, "Save")),
      ui.Button({ variant, disabled: true }, "Disabled"),
      ui.Button({ variant, loading: true }, "Saving"),
      ...(variant.appearance.states.selected !== null
        ? [ui.Button({ variant, iconStart: star, selected: true }, "Selected")]
        : []),
    ),
  ),
  row(
    "icons",
    ui.Button({ variant: "primary", iconStart: plus }, "New"),
    ui.Button({ iconEnd: chevronDown }, "Options"),
    ui.Button({ variant: "ghost", size: "sm", iconStart: download }, "Export"),
    ui.Button(
      { variant: "primary", size: "lg", iconStart: upload, iconEnd: arrowRight },
      "Publish",
    ),
    ui.Button({ variant: "ghost", iconStart: settings, "aria-label": "Settings" }),
    ui.Button({ size: "sm", iconStart: ellipsis, "aria-label": "More" }),
  ),
  row(
    "icon, loading",
    ui.Button({ iconStart: download }, "Export"),
    ui.Button({ iconStart: download, loading: true }, "Export"),
    ui.Button({ size: "lg", iconStart: download }, "Export"),
    ui.Button({ size: "lg", iconStart: download, loading: true }, "Export"),
  ),
  row(
    "selected",
    ui.Button(
      { iconStart: heart, selected: (state) => state.liked, onPress: toggle("liked") },
      "Like",
    ),
    ui.Button({ iconStart: heart, selected: false }, "Like"),
    ui.Button(
      {
        variant: "ghost",
        iconStart: bookmark,
        selected: (state) => state.saved,
        onPress: toggle("saved"),
      },
      "Save",
    ),
    ui.Button({ variant: "ghost", iconStart: bookmark, selected: false }, "Save"),
    ui.Button({
      variant: "ghost",
      size: "sm",
      iconStart: star,
      selected: true,
      "aria-label": "Starred",
    }),
    ui.Button({ iconStart: heart, selected: true, disabled: true }, "Disabled"),
    ui.Button({ variant: "primary", iconStart: bell, selected: true }, "Primary"),
  ),
  ...VARIANTS.map((variant) =>
    row(
      `icon, ${variant}`,
      ...SIZES.map((size) =>
        ui.IconButton({ icon: settings, label: `Settings, ${size}`, variant, size }),
      ),
      ui.IconButton({ icon: settings, label: "Disabled", variant, disabled: true }),
      ui.IconButton({ icon: settings, label: "Loading", variant, loading: true }),
    ),
  ),
  ...extraVariants.map((variant) =>
    row(
      `icon, ${variant.name}`,
      ...SIZES.map((size) =>
        ui.IconButton({ icon: settings, label: `${variant.name}, ${size}`, variant, size }),
      ),
      ui.IconButton({
        icon: settings,
        label: `${variant.name} disabled`,
        variant,
        disabled: true,
      }),
      ui.IconButton({ icon: settings, label: `${variant.name} loading`, variant, loading: true }),
    ),
  ),
  row(
    "icon, selected",
    ui.IconButton({
      icon: pin,
      label: "Pin",
      selected: (state) => state.pinned,
      onPress: toggle("pinned"),
    }),
    ui.IconButton({ icon: pin, label: "Pin", selected: false }),
    ui.IconButton({ icon: star, label: "Star", variant: "secondary", selected: true }),
    ui.IconButton({ icon: star, label: "Star", variant: "secondary", selected: false }),
    ui.IconButton({ icon: heart, label: "Like", size: "sm", selected: true }),
    ui.IconButton({ icon: heart, label: "Like", size: "lg", selected: true }),
    ui.IconButton({ icon: bookmark, label: "Save", selected: true, disabled: true }),
    ui.IconButton({ icon: bell, label: "Notify", variant: "primary", selected: true }),
  ),
  ...(open === "tooltip" ? [] : [tooltips(extraTooltipVariants)]),
];
