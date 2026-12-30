import type { CustomBadgeTone } from "../badge.ts";
import type { CustomBannerTone } from "../banner.ts";
import type { CustomButtonVariant } from "../button.ts";
import type { CustomCardVariant } from "../card.ts";
import type { CustomChipVariant } from "../chip.ts";
import type { CustomTextVariant } from "../text.ts";
import type { CustomTooltipVariant } from "../tooltip.ts";
import { type DesignState, el, screen, ui } from "./kit.ts";
import type { Child, Screen } from "./model.ts";
import {
  anchor,
  directionParam,
  localeParam,
  openOnLoad,
  type Overlay,
  OVERLAYS,
  overlayParam,
  scrollToHash,
} from "./page.ts";
import { accordion } from "./sections/accordion.ts";
import { agentApproval } from "./sections/agent-approval.ts";
import { alertDialog } from "./sections/alert-dialog.ts";
import { appShell } from "./sections/app-shell.ts";
import { aspectRatio } from "./sections/aspect-ratio.ts";
// The design preview of every web app, at `/design`: every token group and every component in
// every variant and state. The mobile app has the same screen at `/design`, and the desktop app
// opens it with `acme --design`.
import { badges } from "./sections/badges.ts";
import { banners } from "./sections/banners.ts";
import { barList } from "./sections/bar-list.ts";
import { buttonGroup } from "./sections/button-group.ts";
import { buttons } from "./sections/buttons.ts";
import { calendar } from "./sections/calendar.ts";
import { card } from "./sections/card.ts";
import { carousel } from "./sections/carousel.ts";
import { chart } from "./sections/chart.ts";
import { checkboxGroup } from "./sections/checkbox-group.ts";
import { chips } from "./sections/chips.ts";
import { codeBlock } from "./sections/code-block.ts";
import { collapsible } from "./sections/collapsible.ts";
import { colorPicker } from "./sections/color-picker.ts";
import { commandPalette } from "./sections/command-palette.ts";
import { CITIES, controls } from "./sections/controls.ts";
import { conversation } from "./sections/conversation.ts";
import { copyButton } from "./sections/copy-button.ts";
import { dateTimePicker } from "./sections/date-time-picker.ts";
import { descriptionList } from "./sections/description-list.ts";
import { dialog } from "./sections/dialog.ts";
import { diffView } from "./sections/diff-view.ts";
import { drawer } from "./sections/drawer.ts";
import { emptyState } from "./sections/empty-state.ts";
import { fieldset } from "./sections/fieldset.ts";
import { fileUpload } from "./sections/file-upload.ts";
import { formField } from "./sections/form-field.ts";
import { formWizard } from "./sections/form-wizard.ts";
import { hoverCard } from "./sections/hover-card.ts";
import { inputGroup } from "./sections/input-group.ts";
import { kbd } from "./sections/kbd.ts";
import { lightbox } from "./sections/lightbox.ts";
import { links } from "./sections/links.ts";
import { list } from "./sections/list.ts";
import { media } from "./sections/media.ts";
import { menu } from "./sections/menu.ts";
import { menubar } from "./sections/menubar.ts";
import { message } from "./sections/message.ts";
import { meter } from "./sections/meter.ts";
import { nativeSelect } from "./sections/native-select.ts";
import { navigation } from "./sections/navigation.ts";
import { numberField } from "./sections/number-field.ts";
import { pinInput } from "./sections/pin-input.ts";
import { progressRing } from "./sections/progress-ring.ts";
import { promptInput } from "./sections/prompt-input.ts";
import { rating } from "./sections/rating.ts";
import { reasoning } from "./sections/reasoning.ts";
import { scrollArea } from "./sections/scroll-area.ts";
import { selection } from "./sections/selection.ts";
import { sidebar } from "./sections/sidebar.ts";
import { skeleton } from "./sections/skeleton.ts";
import { sortableList } from "./sections/sortable-list.ts";
import { sources } from "./sections/sources.ts";
import { sparkline } from "./sections/sparkline.ts";
import { splitButton } from "./sections/split-button.ts";
import { splitter } from "./sections/splitter.ts";
import { spoiler } from "./sections/spoiler.ts";
import { stack } from "./sections/stack.ts";
import { statCard } from "./sections/stat-card.ts";
import { statusDot } from "./sections/status-dot.ts";
import { steps } from "./sections/steps.ts";
import { tabs } from "./sections/tabs.ts";
import { tagInput } from "./sections/tag-input.ts";
import { textFields } from "./sections/text-fields.ts";
import { timeline } from "./sections/timeline.ts";
import { toast } from "./sections/toast.ts";
import { toggleGroup } from "./sections/toggle-group.ts";
import { toolCall } from "./sections/tool-call.ts";
import { toolbar } from "./sections/toolbar.ts";
import { tour } from "./sections/tour.ts";
import { tracker } from "./sections/tracker.ts";
import { treeView } from "./sections/tree-view.ts";
import { colorSpecimens, iconSpecimens, spaceSpecimens, typographySpecimens } from "./specimens.ts";

type Content = (open: Overlay | undefined) => readonly Child<DesignState>[];

// Links after the type styles, since a link takes the type of the text around it.
const typography = (_open?: unknown, extraVariants?: readonly CustomTextVariant[]) => [
  ...typographySpecimens(extraVariants),
  ...links(),
];

// The titles keep their literal types here, so that page.ts can only name a section that exists.
// Each entry stays `["Title", name],` on one line: the documentation site reads them so.
const sections = [
  ["Colors", colorSpecimens],
  ["Typography", typography],
  ["Space, radius, size", spaceSpecimens],
  ["Icons", iconSpecimens],
  ["Buttons", buttons],
  ["Text fields", textFields],
  ["Selection", selection],
  ["Controls", controls],
  ["CheckboxGroup", checkboxGroup],
  ["FileUpload", fileUpload],
  ["NumberField", numberField],
  ["PinInput", pinInput],
  ["ProgressRing", progressRing],
  ["Steps", steps],
  ["ToggleGroup", toggleGroup],
  ["Drawer", drawer],

  ["Chips", chips],
  ["Tabs", tabs],
  ["Navigation", navigation],
  ["Badges", badges],
  ["Banners", banners],
  ["Card", card],
  ["Media", media],
  ["List", list],
  ["Sidebar", sidebar],
  ["Accordion", accordion],
  ["TreeView", treeView],
  ["Splitter", splitter],
  ["Rating", rating],
  ["Carousel", carousel],
  ["ColorPicker", colorPicker],
  ["HoverCard", hoverCard],
  ["Kbd", kbd],
  ["Menu", menu],
  ["Dialog", dialog],
  ["AlertDialog", alertDialog],
  ["CommandPalette", commandPalette],
  ["Collapsible", collapsible],
  ["CopyButton", copyButton],
  ["CodeBlock", codeBlock],
  ["DateTimePicker", dateTimePicker],
  ["FormField", formField],
  ["Fieldset", fieldset],
  ["TagInput", tagInput],
  ["Toast", toast],
  ["Skeleton", skeleton],
  ["Empty state", emptyState],
  ["ButtonGroup", buttonGroup],
  ["Calendar", calendar],
  ["DescriptionList", descriptionList],
  ["InputGroup", inputGroup],
  ["Meter", meter],
  ["Sparkline", sparkline],
  ["SplitButton", splitButton],
  ["StatCard", statCard],
  ["StatusDot", statusDot],
  ["Timeline", timeline],
  ["BarList", barList],
  ["Chart", chart],
  ["Tracker", tracker],
  ["Conversation", conversation],
  ["Message", message],
  ["PromptInput", promptInput],
  ["Reasoning", reasoning],
  ["ToolCall", toolCall],
  ["Sources", sources],
  ["AgentApproval", agentApproval],
  ["DiffView", diffView],
  ["Stack", stack],
  ["AspectRatio", aspectRatio],
  ["AppShell", appShell],
  ["ScrollArea", scrollArea],
  ["Toolbar", toolbar],
  ["Menubar", menubar],
  ["NativeSelect", nativeSelect],
  ["SortableList", sortableList],
  ["Spoiler", spoiler],
  ["FormWizard", formWizard],
  ["Lightbox", lightbox],
  ["Tour", tour],
] as const satisfies readonly (readonly [string, Content])[];

/** The title of a section, which `?open=` names in page.ts. */
export type SectionTitle = (typeof sections)[number][0];

/** The sections in order, by title. Each title is also the section's anchor: `#text-fields`. */
export const SECTIONS: readonly (readonly [title: SectionTitle, content: Content])[] = sections;

export type DesignPreviewOptions = {
  /** More links beside the mode switch, after the one back to the app. */
  links?: readonly { label: string; href: string }[];
  /** The query of the page's address, which `?open=` is read from. */
  search?: string;
  /** Project-defined custom Button/IconButton variants to render in the Buttons section. */
  extraButtonVariants?: readonly CustomButtonVariant[];
  /** Project-defined custom Badge tones to render in the Badges section. */
  extraBadgeTones?: readonly CustomBadgeTone[];
  /** Project-defined custom Banner tones to render in the Banners section. */
  extraBannerTones?: readonly CustomBannerTone[];
  /** Project-defined custom Text variants to render in the Typography section. */
  extraTextVariants?: readonly CustomTextVariant[];
  /** Project-defined custom Card variants to render in the Card section. */
  extraCardVariants?: readonly CustomCardVariant[];
  /** Project-defined custom Chip variants to render in the Chips section. */
  extraChipVariants?: readonly CustomChipVariant[];
  /** Project-defined custom Tooltip variants to render in the Buttons/Tooltip row. */
  extraTooltipVariants?: readonly CustomTooltipVariant[];
};

export function designPreview(options: DesignPreviewOptions = {}): Screen {
  const search = options.search ?? location.search;
  const open = overlayParam(search);
  const locale = localeParam(search);
  const dir = directionParam(search, locale);
  const links = [{ label: "Back to the app", href: "/" }, ...(options.links ?? [])];
  // With `?open=` for an overlay beside its control, the page starts at the control's section.
  const first = SECTIONS.findIndex(([title]) => title === (open && OVERLAYS[open].section));
  const shown = SECTIONS.slice(Math.max(first, 0));
  const state: DesignState = {
    // keep-sorted start block=yes
    agreed: true,
    alertOpen: false,
    align: ["list"],
    answerBranch: 0,
    answerFeedback: "up",
    answering: false,
    archived: 0,
    asking: false,
    attachments: [{ name: "project-brief.pdf", size: 245_760, type: "application/pdf" }],
    bio: "Writes programs for machines that do not exist yet.",
    calendarDate: "2026-03-10",
    checkboxValues: ["email"],
    chosen: "Nothing chosen yet.",
    cities: ["lisbon", "seoul"],
    city: "lisbon",
    confirming: open === "dialog",
    copyName: "Weekly report, my copy",
    country: undefined,
    currentStep: "delivery",
    deleted: open === "toast",
    delivery: "standard",
    density: "comfortable",
    dismissed: false,
    drawerOpen: open === "drawer",
    dueDate: "2026-03-10",
    email: "",
    feedAnswers: 0,
    feedEarlier: 0,
    fileSort: { column: "modified", direction: "descending" },
    filters: ["open", "review"],
    fontSize: 16,
    formatting: ["bold", "italic"],
    leave: undefined,
    lightboxIndex: 0,
    lightboxOpen: open === "lightbox",
    liked: true,
    linked: "Nothing followed yet.",
    meetingTime: undefined,
    menubarChosen: "",
    nativeRole: "editor",
    notes:
      "Ship the weekly report on Monday.\nAsk Grace about the numbers for March.\nBook the room.\nSend the agenda.",
    notifications: true,
    numberValue: 2,
    offices: CITIES,
    opened: "Nothing opened yet.",
    page: "overview",
    paletteLast: "No command selected yet.",
    paletteOpen: false,
    picked: true,
    pinCode: "",
    pinned: true,
    place: "messages",
    plan: "team",
    preferences: ["notifications", "language"],
    priceRange: [20, 75],
    promptDraft: "",
    promptModel: "acme-pro",
    query: "",
    question: ["seats"],
    queued: [],
    reminderDays: ["mon", "thu"],
    reminderTime: "09:30",
    results: 4,
    revealed: false,
    room: "maple",
    saved: true,
    scheduleAt: "2026-03-10T09:30",
    search: "",
    secret: "correct horse",
    selectedTableRows: [],
    sharing: false,
    shellDrawer: false,
    shellPlace: "home",
    shellSize: "expanded",
    shirt: undefined,
    sortableOrder: ["tokens", "primitives", "review", "preview", "release"],
    startDate: undefined,
    stay: { start: "2026-03-10", end: "2026-03-14" },
    submitted: "",
    tablePage: 1,
    tags: ["design-systems", "web"],
    theme: document.documentElement.dataset.theme,
    thinking: false,
    timeZone: undefined,
    toast: open === "toast",
    toastTone: "neutral",
    toolbarWrap: true,
    tourOpen: open === "tour",
    tourStep: 0,
    view: "week",
    volume: 60,
    wizardName: "Acme Studio",
    wizardStep: 0,
    // keep-sorted end
  };
  const main = el(
    "main",
    {
      ...(dir ? { dir } : {}),
      class: "acme-preview mx-auto flex max-w-4xl flex-col gap-12 p-6",
    },
    el(
      "header",
      { class: "flex items-center justify-between" },
      ui.Text({ variant: "display", as: "h1" }, "Acme design system"),
      el(
        "div",
        { class: "flex items-center gap-3" },
        ...links.map(({ label, href }) =>
          el("a", { class: "text-acme-detail text-acme-text-accent underline", href }, label),
        ),
        ui.Button(
          {
            variant: "ghost",
            size: "sm",
            onPress: ({ theme }) => {
              const next = theme === "dark" ? "light" : "dark";
              document.documentElement.dataset.theme = next;
              return { theme: next };
            },
          },
          ({ theme }) => (theme === "dark" ? "Light mode" : "Dark mode"),
        ),
      ),
    ),
    // Stays in view while the page scrolls, so any section is one press away.
    el(
      "nav",
      {
        "aria-label": "Sections",
        class:
          "sticky top-0 z-10 -mx-6 flex gap-1 overflow-x-auto border-b border-acme-border-default bg-acme-background-base px-6 py-2",
      },
      ...SECTIONS.map(([title]) =>
        el(
          "a",
          {
            href: `#${anchor(title)}`,
            class:
              "rounded-full px-3 py-1 text-acme-label whitespace-nowrap text-acme-text-secondary transition-colors hover:bg-acme-control-default hover:text-acme-text-primary",
          },
          title,
        ),
      ),
    ),
    ...shown.map(([title, content]) =>
      el(
        "section",
        { id: anchor(title), class: "flex scroll-mt-20 flex-col gap-4" },
        ui.Text({ variant: "title", as: "h2" }, title),
        ...(title === "Buttons" &&
        (options.extraButtonVariants?.length || options.extraTooltipVariants?.length)
          ? buttons(open, options.extraButtonVariants, options.extraTooltipVariants)
          : title === "Badges" && options.extraBadgeTones?.length
            ? badges(open, options.extraBadgeTones)
            : title === "Banners" && options.extraBannerTones?.length
              ? banners(open, options.extraBannerTones)
              : title === "Typography" && options.extraTextVariants?.length
                ? typography(open, options.extraTextVariants)
                : title === "Card" && options.extraCardVariants?.length
                  ? card(open, options.extraCardVariants)
                  : title === "Chips" && options.extraChipVariants?.length
                    ? chips(open, options.extraChipVariants)
                    : content(open)),
      ),
    ),
  );
  const page = locale ? ui.Labels({ locale, applyDirection: false }, main) : main;
  return screen(state, page, () => {
    scrollToHash();
    return openOnLoad(open);
  });
}
