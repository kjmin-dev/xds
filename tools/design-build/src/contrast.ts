// WCAG 2 contrast checks, run on every token build so an unreadable pairing cannot be committed.

import { checkChartColors } from "./color-vision.ts";
import { colorAt, MODES, type Mode, type Model, type Rgba } from "./model.ts";

export type ContrastPair = {
  foreground: string;
  /** A surface, or its layers in drawing order from the backdrop to the foreground. */
  background: string | string[];
  /** Minimum contrast ratio: 4.5 for body text, 3 for large text and interface parts. */
  minimum: number;
  /**
   * Opaque colors to composite a translucent background over. A surface that sits on arbitrary
   * content has to hold up over both extremes: `over: [WHITE, BLACK]`.
   */
  over?: Rgba[];
};

type Pair = ContrastPair;

export const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
export const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/** Body text needs 4.5:1 (WCAG 1.4.3); interface parts and focus rings need 3:1 (1.4.11). */
export const TEXT = 4.5;
export const PART = 3;

export const SURFACES = ["background.base", "background.surface", "background.raised"];
const STATES = ["default", "hover", "pressed"];
const STATUSES = ["danger", "success", "warning", "info"];

const on = (foreground: string, backgrounds: string[], minimum: number): Pair[] =>
  backgrounds.map((background) => ({ foreground, background, minimum }));

/** The pairings of the foundation colors, which every component draws on. */
const FOUNDATION_PAIRS: Pair[] = [
  ...["text.primary", "text.secondary", "text.accent"].flatMap((text) => on(text, SURFACES, TEXT)),
  ...on(
    "text.on-accent",
    STATES.map((state) => `accent.${state}`),
    TEXT,
  ),
  ...on(
    "text.on-danger",
    STATES.map((state) => `danger.${state}`),
    TEXT,
  ),
  ...on(
    "text.primary",
    STATES.map((state) => `control.${state}`),
    TEXT,
  ),
  // Tertiary text is for the page and for surfaces on it, not for raised surfaces.
  ...on("text.tertiary", ["background.base", "background.surface"], TEXT),
  ...on("text.accent", ["accent.subtle"], TEXT),
  ...on("text.primary", ["accent.subtle", "accent.subtle-hover", "accent.subtle-pressed"], TEXT),
  // Secondary text reads on a selected surface at rest and under a pointer, not while pressed.
  ...on("text.secondary", ["accent.subtle", "accent.subtle-hover"], TEXT),
  ...on("text.on-inverse", ["background.inverse"], TEXT),
  // Checked here as well as through the toast's action, which takes it, so a component that
  // takes it later is covered by this pair.
  ...on("text.accent-on-inverse", ["background.inverse"], TEXT),
  // The overlay sits on pictures, so it has to carry its text over the lightest and the darkest.
  {
    foreground: "overlay.text",
    background: "overlay.background",
    minimum: TEXT,
    over: [WHITE, BLACK],
  },
  {
    foreground: "overlay.accent",
    background: "overlay.background",
    minimum: PART,
    over: [WHITE, BLACK],
  },
  ...STATUSES.flatMap((status) =>
    on(`status.${status}`, [...SURFACES, `status.${status}-subtle`], TEXT),
  ),
  // Glass previews scroll these colored rows underneath the navigation surfaces.
  ...on(
    "text.primary",
    STATUSES.map((status) => `status.${status}-subtle`),
    TEXT,
  ),
  ...on("border.strong", SURFACES, PART),
  ...on("border.focus", SURFACES, PART),
  ...on("accent.default", SURFACES, PART),
  // The thumb of a scrollbar where the client draws its own (GPUI): at rest and under a pointer,
  // over the page and over each surface of a component that scrolls.
  ...["border.strong", "text.secondary"].flatMap((thumb) =>
    on(thumb, [...SURFACES, "sidebar.background", "menu.background", "dialog.background"], PART),
  ),
];

/**
 * The pairings a component actually draws, whatever they alias today, under the color group of
 * the component that draws them. Each component adds its own entry, and the entries stay in
 * alphabetical order, so that two pull requests that each add a component add them in
 * different places.
 */
const COMPONENT_PAIRS: Record<string, Pair[]> = {
  // keep-sorted start block=yes by_regex=['^\s*"?([\w-]+)"?:']
  accordion: [
    ...["text.primary", "text.secondary"].flatMap((text) =>
      on(text, ["accordion.header-background-hover", "accordion.header-background-pressed"], TEXT),
    ),
    ...on(
      "accordion.icon",
      [...SURFACES, "accordion.header-background-hover", "accordion.header-background-pressed"],
      PART,
    ),
  ],
  approval: ["low", "medium", "high"].flatMap((level) => on(`approval.${level}`, SURFACES, PART)),
  avatar: [
    ...on("avatar.text", ["avatar.background"], TEXT),
    ...on("avatar.overflow-text", ["avatar.overflow-background"], TEXT),
  ],
  badge: [
    ...["neutral", "accent", "success", "warning", "danger"].flatMap((tone) =>
      on(`badge.${tone}.text`, [`badge.${tone}.background`], TEXT),
    ),
    {
      foreground: "badge.overlay.text",
      background: "badge.overlay.background",
      minimum: TEXT,
      over: [WHITE, BLACK],
    },
    ...on("badge.count.text", ["badge.count.background"], TEXT),
  ],
  banner: [
    ...STATUSES.flatMap((tone) => [
      ...on("banner.text", [`banner.${tone}.background`], TEXT),
      ...on(`banner.${tone}.accent`, [`banner.${tone}.background`], PART),
    ]),
    // A banner's dismiss control is a ghost button, and its action a secondary one, on the tint.
    ...on(
      "button.ghost.text",
      STATUSES.map((tone) => `banner.${tone}.background`),
      TEXT,
    ),
  ],
  "bar-list": [
    ...on("text.primary", ["bar-list.fill", "bar-list.track"], TEXT),
    ...on("bar-list.bar", SURFACES, PART),
  ],
  breadcrumb: [
    ...on("breadcrumb.current", SURFACES, TEXT),
    ...on("breadcrumb.separator", SURFACES, PART),
  ],
  button: [
    ...["primary", "secondary", "danger"].flatMap((variant) =>
      on(
        `button.${variant}.text`,
        ["background", "background-hover", "background-pressed"].map(
          (state) => `button.${variant}.${state}`,
        ),
        TEXT,
      ),
    ),
    ...on(
      "button.ghost.text",
      [...SURFACES, "button.ghost.background-hover", "button.ghost.background-pressed"],
      TEXT,
    ),
    ...on(
      "button.selected.text",
      ["background", "background-hover", "background-pressed"].map(
        (state) => `button.selected.${state}`,
      ),
      TEXT,
    ),
    // The outline is what tells a selected button from a tinted one without relying on hue.
    ...on("button.selected.border", ["button.selected.background", ...SURFACES], PART),
  ],
  card: [
    ...["text.primary", "text.secondary"].flatMap((text) =>
      on(text, ["card.background-hover", "card.background-pressed"], TEXT),
    ),
    ...on("card.border-selected", SURFACES, PART),
    // A media card keeps its own action, usually a ghost icon button, on the card's hover fills.
    ...on("button.ghost.text", ["card.background-hover", "card.background-pressed"], TEXT),
  ],
  // The touch clients draw the indicators on whatever surface the carousel sits on, not on its own.
  carousel: [
    ...on("carousel.active", ["carousel.background", ...SURFACES], PART),
    ...on("carousel.inactive", ["carousel.background", ...SURFACES], PART),
    ...on("carousel.text", ["carousel.background"], TEXT),
  ],
  chart: [
    ...["1", "2", "3", "4", "5", "6"].flatMap((slot) => on(`chart.${slot}`, SURFACES, PART)),
    ...on("chart.axis", SURFACES, TEXT),
  ],
  // A switch and a checkbox have to be visible when off, and their state has to be readable.
  checkbox: [
    ...on("checkbox.border", SURFACES, PART),
    ...on("checkbox.background-checked", SURFACES, PART),
    ...on("checkbox.mark", ["checkbox.background-checked"], PART),
  ],
  "checkbox-group": [
    ...on("checkbox.border", SURFACES, PART),
    ...on("checkbox.background-checked", SURFACES, PART),
    ...on("checkbox.mark", ["checkbox.background-checked"], PART),
    ...["text.primary", "text.secondary", "status.danger"].flatMap((text) =>
      on(text, SURFACES, TEXT),
    ),
  ],
  chip: [
    ...on(
      "chip.text",
      ["chip.background", "chip.background-hover", "chip.background-pressed"],
      TEXT,
    ),
    ...on(
      "chip.selected-text",
      [
        "chip.selected-background",
        "chip.selected-background-hover",
        "chip.selected-background-pressed",
      ],
      TEXT,
    ),
    ...on("chip.selected-border", ["chip.selected-background", ...SURFACES], PART),
  ],
  "code-block": [
    ...on("text.primary", ["kbd.background"], TEXT),
    // The parts of code by what they are, and the numbers of the lines.
    ...[
      "code-block.comment",
      "code-block.keyword",
      "code-block.number",
      "code-block.string",
      "text.secondary",
    ].flatMap((text) => on(text, ["kbd.background"], TEXT)),
  ],
  "color-picker": [
    ...on("color-picker.thumb-light", ["color-picker.thumb-dark"], PART),
    ...on("color-picker.text", ["color-picker.surface", ...SURFACES], TEXT),
    ...on("color-picker.error", ["color-picker.surface", ...SURFACES], TEXT),
    ...on("color-picker.border", ["color-picker.surface", ...SURFACES], PART),
    ...on("color-picker.focus", ["color-picker.surface", ...SURFACES], PART),
  ],
  combobox: [
    // Multi-select combobox tags draw their label and remove button over chip surfaces inside the field.
    ...on("chip.text", ["chip.background"], TEXT),
    ...on("button.ghost.text", ["chip.background", "field.background"], TEXT),
  ],
  "date-picker": [
    // DatePicker: the days on the calendar's surface, on the sheet on touch, and under a pointer.
    ...on(
      "date-picker.day-text",
      [
        "date-picker.background",
        "sheet.background",
        "date-picker.day-background-hover",
        "date-picker.day-background-pressed",
      ],
      TEXT,
    ),
    ...on(
      "date-picker.today-text",
      ["date-picker.background", "sheet.background", "date-picker.day-background-hover"],
      TEXT,
    ),
    ...on("date-picker.today-border", ["date-picker.background", "sheet.background"], PART),
    ...on(
      "date-picker.selected-text",
      [
        "date-picker.selected-background",
        "date-picker.selected-background-hover",
        "date-picker.selected-background-pressed",
      ],
      TEXT,
    ),
    ...on("date-picker.selected-background", ["date-picker.background", "sheet.background"], PART),
    ...on("date-picker.heading", ["date-picker.background", "sheet.background"], TEXT),
    ...on("date-picker.weekday", ["date-picker.background", "sheet.background"], TEXT),
    // DateRangePicker: what is drawn on the band between the ends. The band is not checked
    // against the calendar's surface: it is a fill that shows the span, as a selected Chip's is,
    // and in dark mode it differs from the surface by hue more than by lightness. The ends, drawn
    // as the chosen day, carry the choice, so their circle must stand off the band.
    ...on(
      "date-picker.range-text",
      [
        "date-picker.range-background",
        "date-picker.range-background-hover",
        "date-picker.range-background-pressed",
      ],
      TEXT,
    ),
    ...on(
      "date-picker.today-text",
      ["date-picker.range-background", "date-picker.range-background-hover"],
      TEXT,
    ),
    ...on("date-picker.today-border", ["date-picker.range-background"], PART),
    ...on("date-picker.selected-background", ["date-picker.range-background"], PART),
    ...on("border.focus", ["date-picker.range-background"], PART),
  ],
  dialog: [
    ...on("dialog.title", ["dialog.background"], TEXT),
    ...on("dialog.text", ["dialog.background"], TEXT),
    // A dialog's actions are buttons on its surface; the ghost one has no fill of its own.
    ...on("button.ghost.text", ["dialog.background"], TEXT),
    ...on("field.border", ["dialog.background"], PART),
  ],
  diff: [
    ...on("diff.added-text", ["diff.added-bg"], TEXT),
    ...on("diff.removed-text", ["diff.removed-bg"], TEXT),
    ...on("diff.gutter", SURFACES, TEXT),
  ],
  drawer: [
    ...[
      "dialog.title",
      "dialog.text",
      "text.primary",
      "text.secondary",
      "button.ghost.text",
    ].flatMap((text) => on(text, ["dialog.background"], TEXT)),
    ...on("field.border", ["dialog.background"], PART),
    ...on("border.focus", ["dialog.background"], PART),
  ],
  "empty-state": [...on("empty-state.icon", SURFACES, PART)],
  fab: [
    ...on("fab.text", ["fab.background"], TEXT),
    ...on("fab.neutral-text", ["fab.neutral-background"], TEXT),
    ...on("fab.background", SURFACES, PART),
  ],
  field: [
    ...on("field.text", ["field.background"], TEXT),
    ...on("field.placeholder", ["field.background"], TEXT),
    ...["border", "border-focus", "border-invalid"].flatMap((border) =>
      on(`field.${border}`, ["field.background"], PART),
    ),
    // The clear control of a search field is a ghost button inside the field.
    ...on("button.ghost.text", ["field.background"], TEXT),
  ],
  "file-upload": [
    // The files' own rows, which stand on a field's surface on touch and stay readable while the
    // field is disabled.
    ...on("status.success", ["field.background", "background.disabled", ...SURFACES], PART),
    ...["text.primary", "text.secondary", "button.ghost.text"].flatMap((text) =>
      on(text, ["field.background", ...SURFACES, "accent.subtle"], TEXT),
    ),
    ...on("status.danger", ["field.background", "background.disabled", ...SURFACES], TEXT),
    ...on(
      "button.secondary.text",
      [
        "button.secondary.background",
        "button.secondary.background-hover",
        "button.secondary.background-pressed",
      ],
      TEXT,
    ),
    ...["field.border", "field.border-focus", "field.border-invalid", "border.focus"].flatMap(
      (border) => on(border, ["field.background", ...SURFACES], PART),
    ),
  ],
  // Glass may cover any content. Check both ends of the luminance range before the decorative
  // edge highlight, including the opaque surface used with reduced transparency.
  glass: [
    ...on("glass.foreground", ["glass.fallback"], TEXT),
    {
      foreground: "glass.foreground",
      background: "glass.tint",
      minimum: TEXT,
      over: [WHITE, BLACK],
    },
    {
      foreground: "glass.foreground",
      background: ["glass.tint", "glass.highlight"],
      minimum: TEXT,
      over: [WHITE, BLACK],
    },
    ...["text.primary", "text.secondary", "text.accent", "sheet.handle"].flatMap((foreground) => {
      const minimum = foreground === "sheet.handle" ? PART : TEXT;
      return [
        ...on(foreground, ["glass.fallback"], minimum),
        { foreground, background: "glass.tint-strong", minimum, over: [WHITE, BLACK] },
        // The handle sits just below the strongest part of the edge highlight.
        {
          foreground,
          background: ["scrim", "glass.tint-strong", "glass.highlight"],
          minimum,
          over: [WHITE, BLACK],
        },
      ];
    }),
  ],
  kbd: [...on("kbd.text", ["kbd.background"], TEXT)],
  link: ["link.text", "link.text-hover", "link.text-pressed"].flatMap((text) =>
    on(text, SURFACES, TEXT),
  ),
  "list-row": ["text.primary", "text.secondary"].flatMap((text) =>
    on(
      text,
      [
        "list-row.background-hover",
        "list-row.background-pressed",
        "list-row.background-selected",
        "list-row.background-selected-hover",
      ],
      TEXT,
    ),
  ),
  menu: [
    // A select option can carry a description in secondary text.
    ...["menu.text", "text.secondary"].flatMap((text) =>
      on(
        text,
        ["menu.background", "menu.item-background-hover", "menu.item-background-pressed"],
        TEXT,
      ),
    ),
    ...on(
      "menu.icon",
      ["menu.background", "menu.item-background-hover", "menu.item-background-pressed"],
      PART,
    ),
    ...on("menu.danger-text", ["menu.background", "menu.danger-background-hover"], TEXT),
    // On touch a menu is a bottom sheet, so its rows sit on the sheet's surface.
    ...on("menu.text", ["sheet.background"], TEXT),
    ...on("text.secondary", ["sheet.background"], TEXT),
    ...on("menu.danger-text", ["sheet.background"], TEXT),
    ...on("menu.icon", ["sheet.background"], PART),
  ],
  message: [
    ...on("message.user-text", ["message.user-bg"], TEXT),
    ...on("message.assistant-text", ["message.assistant-bg"], TEXT),
    // What Markdown draws in a message: its links. A system message is on the page's own surfaces,
    // which one of them depends on the client.
    ...["link.text", "link.text-hover", "link.text-pressed"].flatMap((text) =>
      on(text, ["message.user-bg", "message.assistant-bg", ...SURFACES], TEXT),
    ),
  ],
  meter: [
    ...["progress.fill", "status.success", "status.warning", "status.danger"].flatMap((fill) =>
      on(fill, ["progress.track"], PART),
    ),
    ...["text.primary", "text.secondary"].flatMap((text) => on(text, SURFACES, TEXT)),
  ],
  "navigation-rail": [
    ...on("tab-bar.text-selected", ["tab-bar.selected-background", "tab-bar.background"], TEXT),
    ...on("tab-bar.text", ["tab-bar.background"], TEXT),
  ],
  "number-field": [
    ...on("field.text", ["field.background", "button.ghost.background-hover"], TEXT),
    ...on(
      "button.ghost.text",
      ["field.background", "button.ghost.background-hover", "button.ghost.background-pressed"],
      TEXT,
    ),
    ...["field.border", "field.border-focus", "field.border-invalid"].flatMap((border) =>
      on(border, ["field.background", ...SURFACES], PART),
    ),
    ...["text.primary", "text.secondary", "status.danger"].flatMap((text) =>
      on(text, SURFACES, TEXT),
    ),
  ],
  pagination: [
    ...on(
      "pagination.text",
      [...SURFACES, "pagination.background-hover", "pagination.background-pressed"],
      TEXT,
    ),
    ...on("pagination.text-current", ["pagination.background-current"], TEXT),
    ...on("pagination.border-current", ["pagination.background-current", ...SURFACES], PART),
    ...on("pagination.gap", SURFACES, TEXT),
  ],
  "pin-input": [
    ...on("field.text", ["field.background"], TEXT),
    ...["field.border", "field.border-focus", "field.border-invalid"].flatMap((border) =>
      on(border, ["field.background", ...SURFACES], PART),
    ),
    ...["text.primary", "text.secondary", "status.danger"].flatMap((text) =>
      on(text, SURFACES, TEXT),
    ),
  ],
  popover: [
    ...on("popover.title", ["popover.background"], TEXT),
    ...on("popover.text", ["popover.background"], TEXT),
  ],
  progress: [...on("progress.fill", ["progress.track"], PART)],
  "progress-ring": [
    ...on("progress.fill", ["progress.track"], PART),
    ...on("text.primary", SURFACES, TEXT),
  ],
  radio: [
    ...on("radio.border", SURFACES, PART),
    ...on("radio.border-checked", SURFACES, PART),
    ...on("radio.dot", SURFACES, PART),
  ],
  rating: ["filled", "empty", "hover", "disabled"].flatMap((name) =>
    on(`rating.${name}`, SURFACES, PART),
  ),
  segmented: [
    ...on("segmented.text", ["segmented.track"], TEXT),
    ...on("segmented.selected-text", ["segmented.selected-background"], TEXT),
  ],
  sheet: [
    ...on("sheet.handle", ["sheet.background"], PART),
    ...["text.primary", "text.secondary"].flatMap((text) => on(text, ["sheet.background"], TEXT)),
  ],
  sidebar: [
    ...on("sidebar.section-title", ["sidebar.background"], TEXT),
    ...["text.primary", "text.secondary"].flatMap((text) => on(text, ["sidebar.background"], TEXT)),
  ],
  // A slider's value shows in the fill against the track, and its thumb by its outline.
  slider: [
    ...on("slider.fill", ["slider.track", ...SURFACES], PART),
    ...on("slider.thumb-border", ["slider.track", "slider.thumb", ...SURFACES], PART),
  ],
  sparkline: ["text.accent", "status.success", "status.danger", "text.secondary"].flatMap(
    (stroke) => on(stroke, SURFACES, PART),
  ),
  splitter: [
    ...on("splitter.handle", ["splitter.background"], PART),
    ...on("splitter.focus", ["splitter.background"], PART),
  ],
  "stat-card": ["text.primary", "text.secondary", "status.success", "status.danger"].flatMap(
    (text) => on(text, ["background.surface"], TEXT),
  ),
  "status-dot": [
    ...[
      "text.secondary",
      "text.accent",
      "status.success",
      "status.warning",
      "status.danger",
    ].flatMap((dot) => on(dot, SURFACES, PART)),
    ...on("text.primary", SURFACES, TEXT),
  ],
  steps: [
    ...["text.primary", "text.secondary", "status.danger", "button.ghost.text"].flatMap((text) =>
      on(text, SURFACES, TEXT),
    ),
    ...on("status.danger", ["status.danger-subtle"], TEXT),
    ...["border.strong", "border.focus", "status.danger"].flatMap((border) =>
      on(border, SURFACES, PART),
    ),
  ],
  swipe: [
    ...on("swipe.accent-text", ["swipe.accent-bg"], TEXT),
    ...on("swipe.danger-text", ["swipe.danger-bg"], TEXT),
  ],
  switch: [
    ...on("switch.track", SURFACES, PART),
    ...on("switch.track-on", SURFACES, PART),
    ...on("switch.thumb", ["switch.track", "switch.track-on"], PART),
  ],
  "tab-bar": [
    ...on("tab-bar.text-selected", ["tab-bar.selected-background"], TEXT),
    ...on("tab-bar.text", ["tab-bar.background"], TEXT),
    ...on("tab-bar.text-selected", ["tab-bar.background"], TEXT),
  ],
  table: [
    // On the second a row that is selected or pressed.
    ...on("table.text", ["table.background", "table.header-background"], TEXT),
    // The cell of an empty table.
    ...on("text.secondary", ["table.background"], TEXT),
    ...on("table.header-text", ["table.header-background"], TEXT),
    // On the second the header of a column that is being moved.
    ...on("table.header-text-hover", ["table.header-background", "table.background"], TEXT),
    // The line where that column goes.
    ...on("border.focus", ["table.header-background"], PART),
  ],
  tabs: [
    ...["tabs.text", "tabs.text-hover", "tabs.text-selected"].flatMap((text) =>
      on(text, SURFACES, TEXT),
    ),
    ...on("tabs.indicator", SURFACES, PART),
  ],
  thumbnail: [...on("thumbnail.icon", ["thumbnail.background"], PART)],
  timeline: [
    ...["text.primary", "text.secondary"].flatMap((text) => on(text, SURFACES, TEXT)),
    ...on("text.tertiary", ["background.base", "background.surface"], TEXT),
    ...[
      "text.secondary",
      "text.accent",
      "status.success",
      "status.warning",
      "status.danger",
    ].flatMap((dot) => on(dot, SURFACES, PART)),
  ],
  toast: [
    ...on("toast.text", ["toast.background"], TEXT),
    ...on("toast.action", ["toast.background"], TEXT),
    ...STATUSES.flatMap((tone) => on(`toast.${tone}`, ["toast.background"], PART)),
  ],
  "toggle-group": [
    ...on(
      "button.secondary.text",
      [
        "button.secondary.background",
        "button.secondary.background-hover",
        "button.secondary.background-pressed",
      ],
      TEXT,
    ),
    ...on(
      "button.selected.text",
      [
        "button.selected.background",
        "button.selected.background-hover",
        "button.selected.background-pressed",
      ],
      TEXT,
    ),
    ...on("button.selected.border", ["button.selected.background", ...SURFACES], PART),
    ...on("border.focus", SURFACES, PART),
  ],
  tooltip: [...on("tooltip.text", ["tooltip.background"], TEXT)],
  "top-bar": [
    ...on("top-bar.text", ["top-bar.background"], TEXT),
    ...on("top-bar.action", ["top-bar.background"], TEXT),
    ...on("top-bar.action", ["top-bar.action-background"], PART),
  ],
  tour: [...on("tour.text", ["tour.background"], TEXT), ...on("tour.border", SURFACES, PART)],
  tracker: ["success", "warning", "danger", "info", "empty"].flatMap((tone) =>
    on(`tracker.${tone}`, SURFACES, PART),
  ),
  tree: [
    ...on("tree.disabled", ["tree.background", "tree.selected-background"], TEXT),
    ...on("tree.border", ["tree.background", "tree.selected-background"], PART),
    ...on("tree.text", ["tree.background"], TEXT),
    ...on("tree.selected-text", ["tree.selected-background"], TEXT),
  ],
  // keep-sorted end
};

const PAIRS: Pair[] = [...FOUNDATION_PAIRS, ...Object.values(COMPONENT_PAIRS).flat()];

function composite(top: Rgba, bottom: Rgba): Rgba {
  const mix = (a: number, b: number) => a * top.a + b * (1 - top.a);
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(foreground: Rgba, background: Rgba): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * A ratio to two places, rounded down: rounded to the nearest, 4.496 would print as 4.50 beside
 * the 4.5 it falls short of.
 */
export function floor2(ratio: number): string {
  return (Math.floor(ratio * 100) / 100).toFixed(2);
}

/**
 * Returns one message per failing pair among `pairs`. An empty list means every pair passes, in
 * each mode and at both contrasts: at more contrast a pair needs its minimum too, and no less
 * contrast than it has at the standard one, since that is what the person asked for.
 */
export function checkContrastPairs(model: Model, pairs: ContrastPair[]): string[] {
  const byPath = new Map(model.colors.map((token) => [token.path.join("."), token]));
  const color = (path: string, mode: Mode, more: boolean): Rgba => {
    const token = byPath.get(path);
    if (!token) throw new Error(`contrast check refers to the unknown color "${path}"`);
    return colorAt(token, mode, more);
  };

  const failures: string[] = [];
  for (const pair of pairs) {
    const layers = typeof pair.background === "string" ? [pair.background] : pair.background;
    for (const mode of MODES) {
      for (const backdrop of pair.over ?? [WHITE]) {
        const ratio = (more: boolean) => {
          const background = layers.reduce(
            (under, layer) => composite(color(layer, mode, more), under),
            backdrop,
          );
          return contrastRatio(
            composite(color(pair.foreground, mode, more), background),
            background,
          );
        };
        const [standard, more] = [ratio(false), ratio(true)];
        const where = pair.over ? ` over rgb(${backdrop.r} ${backdrop.g} ${backdrop.b})` : "";
        const surface = layers.length > 0 ? layers.toReversed().join(" over ") : "transparent";
        const name = `${pair.foreground} on ${surface}${where}`;
        if (standard < pair.minimum) {
          failures.push(`${name} (${mode}): ${floor2(standard)}:1, needs ${pair.minimum}:1`);
        }
        if (more < pair.minimum) {
          failures.push(
            `${name} (${mode}, more contrast): ${floor2(more)}:1, needs ${pair.minimum}:1`,
          );
        } else if (more < standard - 0.005) {
          failures.push(
            `${name} (${mode}, more contrast): ${floor2(more)}:1, less than the ` +
              `${floor2(standard)}:1 of the standard contrast`,
          );
        }
      }
    }
  }
  return failures;
}

/**
 * Returns one message per failing built-in pair, and per pair of chart colors that a kind of color
 * vision cannot tell apart.
 */
export function checkContrast(model: Model): string[] {
  return [...checkContrastPairs(model, PAIRS), ...checkChartColors(model)];
}
