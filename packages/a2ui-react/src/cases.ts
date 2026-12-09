// Recorded cases: what an agent sends, what a person does, and what should follow. Each case is
// a stream of A2UI messages, the person's steps, the actions the agent should get back, the
// values the data model should hold, and what a person meets on screen, as roles, names and
// states. The browser tests (test/cases.test.tsx) replay every case through A2UI's renderer with
// the xds catalogs and check each of those; the preview draws the streams, and the A2UI consumer
// check compares the preview of the published packages with this one's.
//
// The cases test xds's implementations, not the renderer: between them they draw every
// component of the catalogs, bind every kind of value a person changes, and send every kind of
// action.

import { XDS_CATALOG_ID, XDS_POINTER_CATALOG_ID } from "./index.ts";

/** A2UI's basic catalog, which lays out the xds components. */
const BASIC = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

/** An element a person finds by its role and accessible name. */
export type Target = { role: string; name: string; exact?: boolean };

export type Step =
  /** Presses an element. */
  | { click: Target }
  /** Presses the visible text of a label, as a person presses a switch or a radio button. */
  | { clickText: string }
  /** Types into a field after clearing it. */
  | { fill: Target; text: string }
  /** Presses a key, such as `Enter` or `Escape`. */
  | { press: string }
  /** Rests the pointer on an element. */
  | { hover: Target }
  /** Checks what is on screen between two steps, such as a dialog that the next one closes. */
  | { see: Expected };

/** What a person should meet on screen, and in which state. */
export type Expected = Target & {
  value?: string;
  checked?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  selected?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  /** The element is not on screen at all. */
  absent?: true;
};

export type Case = {
  name: string;
  title: string;
  /** What the case shows, for the preview. */
  description: string;
  /** What the agent sends, in order. */
  messages: readonly Record<string, unknown>[];
  /** On screen once the stream is drawn. */
  screen: readonly Expected[];
  steps: readonly Step[];
  /** On screen after the steps. */
  after?: readonly Expected[];
  /** The actions the agent receives, in order: their names and contexts. */
  actions: readonly { name: string; context?: Record<string, unknown> }[];
  /** Values the data model holds after the steps, by path. */
  data?: Readonly<Record<string, unknown>>;
  /**
   * Draws the basic catalog with xds (`xdsBasicCatalog`) in place of A2UI's own components: the
   * stream of an agent that knows only the basic catalog.
   */
  xdsBasic?: true;
};

const surface = (surfaceId: string, dataModel: Record<string, unknown> = {}) => ({
  version: "1.0",
  createSurface: { surfaceId, catalogId: XDS_CATALOG_ID, dataModel },
});

const components = (surfaceId: string, list: Record<string, unknown>[]) => ({
  version: "1.0",
  updateComponents: { surfaceId, components: list },
});

const column = (id: string, children: string[]) => ({
  id,
  component: "Column",
  "@catalogId": BASIC,
  children,
});

const row = (id: string, children: string[]) => ({
  id,
  component: "Row",
  "@catalogId": BASIC,
  children,
  align: "center",
});

const path = (to: string) => ({ "@path": to });
const event = (name: string, context?: Record<string, unknown>) => ({
  event: { name, ...(context ? { context } : {}) },
});
const required = (to: string, message: string) => ({
  condition: { "@call": "required", catalogId: BASIC, args: { value: path(to) } },
  message,
});

/** A surface of the basic catalog alone, as an agent that knows no other writes it. */
const basicSurface = (surfaceId: string, dataModel: Record<string, unknown> = {}) => ({
  version: "1.0",
  createSurface: { surfaceId, catalogId: BASIC, dataModel },
});

/** A picture that needs no network: a square of two colors, as a data URL. */
const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#6d7fd6"/><rect width="8" height="9" fill="#3b4a9c"/></svg>',
)}`;

export const CASES: readonly Case[] = [
  {
    name: "ring-and-toggles",
    title: "Progress ring and toggle group",
    description:
      "A determinate circular progress ring and a formatting toggle group bound to the data model.",
    messages: [
      surface("ring-and-toggles", { formatting: ["bold"], progress: 0.65 }),
      components("ring-and-toggles", [
        column("root", ["ring", "toggles"]),
        {
          id: "ring",
          component: "ProgressRing",
          label: "Upload progress",
          value: path("/progress"),
          size: "md",
          showValue: true,
        },
        {
          id: "toggles",
          component: "ToggleGroup",
          label: "Formatting",
          multiple: true,
          options: [
            { value: "bold", label: "Bold" },
            { value: "italic", label: "Italic" },
          ],
          values: path("/formatting"),
        },
      ]),
    ],
    screen: [
      { role: "progressbar", name: "Upload progress" },
      { role: "group", name: "Formatting" },
      { role: "button", name: "Bold", pressed: true },
      { role: "button", name: "Italic", pressed: false },
    ],
    steps: [{ click: { role: "button", name: "Italic" } }],
    after: [
      { role: "button", name: "Bold", pressed: true },
      { role: "button", name: "Italic", pressed: true },
    ],
    actions: [],
    data: { "/formatting": ["bold", "italic"], "/progress": 0.65 },
  },
  {
    name: "structured-inputs",
    title: "Choices, numbers and codes",
    description:
      "Independent choices, an empty numeric value, a leading-zero code, and explicit flow steps bound to the model.",
    messages: [
      surface("structured-inputs", { values: [], quantity: 1, code: "", step: "account" }),
      components("structured-inputs", [
        column("root", ["choices", "quantity", "code", "flow"]),
        {
          id: "choices",
          component: "CheckboxGroup",
          label: "Channels",
          options: [
            { value: "email", label: "Email" },
            { value: "sms", label: "SMS" },
          ],
          values: path("/values"),
        },
        {
          id: "quantity",
          component: "NumberField",
          label: "Quantity",
          value: path("/quantity"),
          min: 0,
          max: 10,
          step: 0.5,
        },
        { id: "code", component: "PinInput", label: "Code", value: path("/code"), length: 4 },
        {
          id: "flow",
          component: "Steps",
          label: "Checkout",
          value: path("/step"),
          steps: [
            { value: "account", label: "Account", completed: true },
            { value: "delivery", label: "Delivery" },
          ],
        },
      ]),
    ],
    screen: [
      { role: "group", name: "Channels" },
      { role: "spinbutton", name: "Quantity", value: "1" },
      { role: "textbox", name: "Digit 1 of 4" },
      { role: "list", name: "Checkout" },
    ],
    steps: [
      { click: { role: "checkbox", name: "SMS" } },
      { fill: { role: "spinbutton", name: "Quantity" }, text: "" },
      { fill: { role: "textbox", name: "Digit 1 of 4" }, text: "0123" },
      { click: { role: "button", name: "Delivery" } },
    ],
    after: [
      { role: "checkbox", name: "SMS", checked: true },
      { role: "spinbutton", name: "Quantity", value: "" },
    ],
    actions: [],
    data: { "/values": ["sms"], "/quantity": undefined, "/code": "0123", "/step": "delivery" },
  },
  {
    name: "drawer",
    title: "A side panel",
    description: "A pointer panel closes through its bound open state and sends its close action.",
    messages: [
      surface("drawer", { open: true }),
      components("drawer", [
        column("root", ["panel"]),
        {
          id: "panel",
          component: "Drawer",
          "@catalogId": XDS_POINTER_CATALOG_ID,
          title: "Project details",
          open: path("/open"),
          side: "end",
          children: ["body"],
          onClose: event("detailsClosed"),
        },
        { id: "body", component: "Text", text: "Review the project details." },
      ]),
    ],
    screen: [{ role: "dialog", name: "Project details" }],
    steps: [{ click: { role: "button", name: "Close", exact: true } }],
    after: [{ role: "dialog", name: "Project details", absent: true }],
    actions: [{ name: "detailsClosed" }],
    data: { "/open": false },
  },
  {
    name: "booking",
    title: "A form",
    description:
      "Fields bound to the data model, a check that holds the button back until the name is given, and the form's values sent with the action.",
    messages: [
      surface("booking", { form: { name: "", room: "double", guests: 2, breakfast: false } }),
      components("booking", [
        column("root", ["heading", "name", "room", "guests", "breakfast", "book"]),
        { id: "heading", component: "Text", text: "Book a room", variant: "title" },
        {
          id: "name",
          component: "TextField",
          label: "Name",
          value: path("/form/name"),
          description: "As it is on the guest's passport.",
          "@checks": [required("/form/name", "Enter the guest's name.")],
        },
        {
          id: "room",
          component: "RadioGroup",
          label: "Room",
          options: [
            { value: "single", label: "Single" },
            { value: "double", label: "Double" },
            { value: "suite", label: "Suite", description: "With a view of the sea" },
          ],
          value: path("/form/room"),
        },
        {
          id: "guests",
          component: "Slider",
          label: "Guests",
          value: path("/form/guests"),
          min: 1,
          max: 4,
          showValue: true,
        },
        {
          id: "breakfast",
          component: "Checkbox",
          label: "Breakfast",
          checked: path("/form/breakfast"),
        },
        {
          id: "book",
          component: "Button",
          label: "Book",
          variant: "primary",
          "@checks": [required("/form/name", "Enter the guest's name.")],
          onPress: event("book", {
            name: path("/form/name"),
            room: path("/form/room"),
            guests: path("/form/guests"),
            breakfast: path("/form/breakfast"),
          }),
        },
      ]),
    ],
    screen: [
      { role: "textbox", name: "Name", value: "", invalid: true },
      { role: "radio", name: "Double", checked: true },
      { role: "slider", name: "Guests", value: "2" },
      { role: "checkbox", name: "Breakfast", checked: false },
      { role: "button", name: "Book", disabled: true },
    ],
    steps: [
      { fill: { role: "textbox", name: "Name" }, text: "Ada Lovelace" },
      { clickText: "Suite" },
      { clickText: "Breakfast" },
      { click: { role: "button", name: "Book" } },
    ],
    after: [
      { role: "textbox", name: "Name", value: "Ada Lovelace", invalid: false },
      { role: "radio", name: "Suite", checked: true },
      { role: "checkbox", name: "Breakfast", checked: true },
    ],
    actions: [
      {
        name: "book",
        context: { name: "Ada Lovelace", room: "suite", guests: 2, breakfast: true },
      },
    ],
    data: { "/form/name": "Ada Lovelace", "/form/room": "suite", "/form/breakfast": true },
  },
  {
    name: "order",
    title: "A status",
    description:
      "Text, a badge, a progress bar, a row with an avatar and a banner whose button and dismiss button send actions.",
    messages: [
      surface("order", { order: { id: "A-1024", progress: 0.6 } }),
      components("order", [
        column("root", ["banner", "card"]),
        {
          id: "banner",
          component: "Banner",
          tone: "warning",
          title: "Delivery is late",
          message: "The parcel left the depot a day after it was due.",
          action: { label: "Track", onPress: event("track", { order: path("/order/id") }) },
          onDismiss: event("dismiss"),
          dismissLabel: "Dismiss",
        },
        {
          id: "card",
          component: "Card",
          title: "Order A-1024",
          description: "Two items, paid by card",
          children: ["status", "progress", "divider", "courier", "watchers"],
        },
        row("status", ["state", "spinner"]),
        { id: "state", component: "Badge", label: "On the way", tone: "accent", dot: true },
        { id: "spinner", component: "Spinner", size: "sm", label: "Updating" },
        {
          id: "progress",
          component: "ProgressBar",
          label: "Shipping",
          value: path("/order/progress"),
        },
        { id: "divider", component: "Divider" },
        {
          id: "courier",
          component: "ListRow",
          title: "Grace Hopper",
          description: "Your courier",
          leading: "courier_avatar",
          trailing: "eta",
        },
        { id: "courier_avatar", component: "Avatar", name: "Grace Hopper", size: "md" },
        { id: "eta", component: "Text", text: "14:30", variant: "detail", tone: "secondary" },
        {
          id: "watchers",
          component: "AvatarStack",
          label: "Following the order",
          people: [
            { name: "Ada Lovelace" },
            { name: "Alan Turing" },
            { name: "Katherine Johnson" },
          ],
          max: 2,
          size: "sm",
        },
      ]),
    ],
    screen: [
      { role: "alert", name: "" },
      { role: "progressbar", name: "Shipping", value: "60" },
      { role: "img", name: "Grace Hopper" },
      { role: "status", name: "Updating" },
    ],
    steps: [
      { click: { role: "button", name: "Track" } },
      { click: { role: "button", name: "Dismiss" } },
    ],
    actions: [
      { name: "track", context: { order: "A-1024" } },
      { name: "dismiss", context: {} },
    ],
  },
  {
    name: "links",
    title: "Links",
    description:
      "A link that sends an action, an external one that opens its address in a new tab, and a disabled one.",
    messages: [
      surface("links"),
      components("links", [
        column("root", ["intro", "terms", "courier", "invoice"]),
        { id: "intro", component: "Text", text: "The parcel is on its way." },
        {
          id: "terms",
          component: "Link",
          label: "Read the delivery terms",
          onPress: event("terms"),
        },
        {
          id: "courier",
          component: "Link",
          label: "Track it on the courier's site",
          href: "https://example.com/track",
          external: true,
        },
        {
          id: "invoice",
          component: "Link",
          label: "Download the invoice",
          disabled: true,
          onPress: event("invoice"),
        },
      ]),
    ],
    screen: [
      { role: "link", name: "Read the delivery terms" },
      { role: "link", name: "Track it on the courier's site" },
      { role: "link", name: "Download the invoice" },
    ],
    steps: [{ click: { role: "link", name: "Read the delivery terms" } }],
    actions: [{ name: "terms", context: {} }],
  },
  {
    name: "results",
    title: "Pages of results",
    description:
      "A pagination bound to the data model: the steps and the pages write the page to show, which the agent reads to send the next results.",
    messages: [
      surface("results", { results: { page: 1 } }),
      components("results", [
        column("root", ["summary", "pages"]),
        { id: "summary", component: "Text", text: "118 orders, 10 to a page." },
        { id: "pages", component: "Pagination", count: 12, value: path("/results/page") },
      ]),
    ],
    screen: [
      { role: "navigation", name: "Pagination" },
      { role: "button", name: "Previous page" },
      { role: "button", name: "1", exact: true },
      { role: "button", name: "12", exact: true },
      { role: "button", name: "Next page" },
    ],
    steps: [
      { click: { role: "button", name: "Next page" } },
      { click: { role: "button", name: "Next page" } },
      { click: { role: "button", name: "12", exact: true } },
    ],
    after: [
      { role: "button", name: "10", exact: true },
      { role: "button", name: "2", exact: true, absent: true },
    ],
    actions: [],
    data: { "/results/page": 12 },
  },
  {
    name: "settings",
    title: "Choices",
    description:
      "Tabs, a segmented control, a switch, chips and an accordion that write what the person chooses, and a search field that sends its query.",
    messages: [
      surface("settings", {
        tab: "general",
        theme: "system",
        sync: true,
        filters: { unread: false, starred: true },
        open: [],
        query: "",
      }),
      components("settings", [
        column("root", ["tabs", "theme", "sync", "filters", "more", "search"]),
        {
          id: "tabs",
          component: "Tabs",
          label: "Settings",
          items: [
            { value: "general", label: "General", icon: "settings" },
            { value: "privacy", label: "Privacy", icon: "lock" },
          ],
          value: path("/tab"),
        },
        {
          id: "theme",
          component: "SegmentedControl",
          label: "Appearance",
          options: [
            { value: "system", label: "System" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ],
          value: path("/theme"),
        },
        { id: "sync", component: "Switch", label: "Sync across devices", checked: path("/sync") },
        { id: "filters", component: "ChipBar", label: "Filters", children: ["unread", "starred"] },
        { id: "unread", component: "Chip", label: "Unread", selected: path("/filters/unread") },
        {
          id: "starred",
          component: "Chip",
          label: "Starred",
          iconStart: "star",
          selected: path("/filters/starred"),
        },
        {
          id: "more",
          component: "Accordion",
          expanded: path("/open"),
          items: [
            {
              value: "advanced",
              title: "Advanced",
              description: "For people who know what they are changing",
              content: "advanced_text",
            },
          ],
        },
        {
          id: "advanced_text",
          component: "Text",
          text: "Clearing the cache signs you out of every device.",
        },
        {
          id: "search",
          component: "SearchField",
          label: "Search settings",
          value: path("/query"),
          placeholder: "Search",
          onSubmit: event("search", { query: path("/query") }),
        },
      ]),
    ],
    screen: [
      { role: "tab", name: "General", selected: true },
      { role: "radio", name: "System", checked: true },
      { role: "switch", name: "Sync across devices", checked: true },
      { role: "button", name: "Unread", pressed: false },
      { role: "button", name: "Starred", pressed: true },
      { role: "button", name: "Advanced", exact: false, expanded: false },
    ],
    steps: [
      { click: { role: "tab", name: "Privacy" } },
      { clickText: "Dark" },
      { clickText: "Sync across devices" },
      { click: { role: "button", name: "Unread" } },
      { click: { role: "button", name: "Advanced", exact: false } },
      { fill: { role: "searchbox", name: "Search settings" }, text: "fonts" },
      { press: "Enter" },
    ],
    after: [
      { role: "tab", name: "Privacy", selected: true },
      { role: "radio", name: "Dark", checked: true },
      { role: "switch", name: "Sync across devices", checked: false },
      { role: "button", name: "Unread", pressed: true },
      { role: "button", name: "Advanced", exact: false, expanded: true },
    ],
    actions: [{ name: "search", context: { query: "fonts" } }],
    data: {
      "/tab": "privacy",
      "/theme": "dark",
      "/sync": false,
      "/filters/unread": true,
      "/open": ["advanced"],
      "/query": "fonts",
    },
  },
  {
    name: "accent",
    title: "Report accent",
    description: "Swatches update the opaque sRGB color in the data model.",
    messages: [
      surface("accent", { color: "#3366CC" }),
      components("accent", [
        {
          id: "root",
          component: "ColorPicker",
          label: "Accent",
          value: path("/color"),
          swatches: ["#F90"],
        },
      ]),
    ],
    screen: [{ role: "button", name: "#3366CC Accent" }],
    steps: [
      { click: { role: "button", name: "#3366CC Accent" } },
      { click: { role: "button", name: "#FF9900" } },
      { press: "Escape" },
    ],
    after: [{ role: "dialog", name: "Accent", absent: true }],
    data: { "/color": "#FF9900" },
    actions: [],
  },
  {
    name: "reviews",
    title: "Report reviews",
    description: "A rating and a paged report bind their values to the surface data model.",
    messages: [
      surface("reviews", { rating: 2.5, index: 0 }),
      components("reviews", [
        column("root", ["review", "reports"]),
        {
          id: "review",
          component: "Rating",
          label: "Review",
          value: path("/rating"),
          allowHalf: true,
        },
        {
          id: "reports",
          component: "Carousel",
          label: "Reports",
          index: path("/index"),
          items: [
            { id: "design", label: "Design", content: "design" },
            { id: "release", label: "Release", content: "release" },
          ],
        },
        { id: "design", component: "Text", text: "Design review" },
        { id: "release", component: "Text", text: "Release notes" },
      ]),
    ],
    screen: [
      { role: "radiogroup", name: "Review" },
      { role: "region", name: "Reports" },
    ],
    steps: [{ click: { role: "button", name: "Next slide" } }],
    after: [{ role: "button", name: "Release" }],
    data: { "/index": 1 },
    actions: [],
  },
  {
    name: "toolbar",
    title: "A menu and a tooltip",
    description:
      "An icon button with a count, a toggle, a menu that opens from a button and sends the item chosen, and a tooltip and a tree from the pointer catalog, the tree writing what is open and chosen to the data model.",
    messages: [
      surface("toolbar", { pinned: false, unread: 3, expanded: [], selected: [] }),
      components("toolbar", [
        row("root", ["inbox", "pin", "share", "menu", "preview", "files"]),
        {
          id: "files",
          component: "TreeView",
          "@catalogId": XDS_POINTER_CATALOG_ID,
          label: "Files",
          nodes: [{ id: "src", label: "Source", children: [{ id: "readme", label: "Readme" }] }],
          expanded: path("/expanded"),
          selected: path("/selected"),
        },
        {
          id: "preview",
          component: "HoverCard",
          "@catalogId": XDS_POINTER_CATALOG_ID,
          trigger: "preview_button",
          children: ["shortcut"],
          open: path("/previewOpen"),
        },
        { id: "preview_button", component: "Button", label: "Keyboard shortcuts" },
        { id: "shortcut", component: "Kbd", "@catalogId": XDS_POINTER_CATALOG_ID, label: "F2" },
        {
          id: "inbox",
          component: "CountBadge",
          count: path("/unread"),
          label: "unread messages",
          children: "inbox_button",
        },
        {
          id: "inbox_button",
          component: "IconButton",
          icon: "mail",
          label: "Inbox",
          onPress: event("inbox"),
        },
        {
          id: "pin",
          component: "IconButton",
          icon: "pin",
          label: "Pin",
          variant: "secondary",
          selected: path("/pinned"),
          onPress: event("pin", { pinned: path("/pinned") }),
        },
        {
          id: "share",
          component: "Tooltip",
          "@catalogId": XDS_POINTER_CATALOG_ID,
          label: "Share",
          shortcut: "⌘S",
          children: "share_button",
        },
        {
          id: "share_button",
          component: "IconButton",
          icon: "share-2",
          label: "Share",
          onPress: event("share"),
        },
        {
          id: "menu",
          component: "Menu",
          label: "More",
          align: "end",
          trigger: "menu_button",
          items: [
            { label: "Rename", icon: "pencil", onSelect: event("rename") },
            { label: "Copy link", icon: "link", onSelect: event("copy") },
            { separator: true },
            { label: "Delete", icon: "trash", danger: true, onSelect: event("delete") },
          ],
        },
        {
          id: "menu_button",
          component: "IconButton",
          icon: "ellipsis",
          label: "More actions",
        },
      ]),
    ],
    screen: [
      { role: "button", name: "Inbox" },
      { role: "button", name: "Pin", pressed: false },
      { role: "button", name: "More actions", expanded: false },
      { role: "tooltip", name: "Share", absent: true },
      { role: "treeitem", name: "Source", expanded: false },
      { role: "treeitem", name: "Readme", absent: true },
    ],
    steps: [
      { click: { role: "treeitem", name: "Source" } },
      { click: { role: "treeitem", name: "Readme" } },
      { click: { role: "button", name: "Pin" } },
      { click: { role: "button", name: "More actions" } },
      { click: { role: "menuitem", name: "Delete" } },
      { hover: { role: "button", name: "Share" } },
    ],
    after: [
      { role: "button", name: "Pin", pressed: true },
      { role: "tooltip", name: "Share", exact: false },
      { role: "treeitem", name: "Source", expanded: true },
      { role: "treeitem", name: "Readme", selected: true },
    ],
    actions: [
      { name: "pin", context: { pinned: true } },
      { name: "delete", context: {} },
    ],
    data: { "/pinned": true, "/expanded": ["src"], "/selected": ["readme"] },
  },
  {
    name: "confirm",
    title: "A dialog",
    description:
      "A dialog the agent opens with a bound flag, which the person closes with Escape: the flag is written back and the dialog's close action is sent.",
    messages: [
      surface("confirm", { dialog: { open: true } }),
      components("confirm", [
        {
          id: "root",
          component: "Dialog",
          title: "Delete the album?",
          description: "Its 24 photos go to the bin for 30 days.",
          open: path("/dialog/open"),
          onClose: event("closed"),
          children: ["keep_copies"],
          actions: ["cancel", "delete"],
        },
        {
          id: "keep_copies",
          component: "Checkbox",
          label: "Keep copies on this device",
          checked: false,
        },
        { id: "cancel", component: "Button", label: "Cancel", onPress: event("cancel") },
        {
          id: "delete",
          component: "Button",
          label: "Delete",
          variant: "danger",
          onPress: event("delete"),
        },
      ]),
    ],
    screen: [
      { role: "dialog", name: "Delete the album?" },
      { role: "button", name: "Delete" },
    ],
    steps: [{ press: "Escape" }],
    after: [{ role: "dialog", name: "Delete the album?", absent: true }],
    actions: [{ name: "closed", context: {} }],
    data: { "/dialog/open": false },
  },
  {
    name: "share",
    title: "A popover",
    description:
      "A popover beside the button that opens it, its open flag bound: the person opens it, sees what it holds, and closes it with Escape, and the flag is written back each time.",
    messages: [
      surface("share", { share: { open: false } }),
      components("share", [
        {
          id: "root",
          component: "Popover",
          title: "Share the album",
          open: path("/share/open"),
          trigger: "share_button",
          children: ["share_note", "copy"],
        },
        { id: "share_button", component: "Button", label: "Share" },
        {
          id: "share_note",
          component: "Text",
          text: "Everyone with the link can see its 24 photos.",
        },
        { id: "copy", component: "Button", label: "Copy the link", onPress: event("copy") },
      ]),
    ],
    screen: [
      { role: "button", name: "Share", expanded: false },
      { role: "dialog", name: "Share the album", absent: true },
    ],
    steps: [
      { click: { role: "button", name: "Share" } },
      { see: { role: "dialog", name: "Share the album" } },
      { click: { role: "button", name: "Copy the link" } },
      { press: "Escape" },
    ],
    after: [
      { role: "dialog", name: "Share the album", absent: true },
      { role: "button", name: "Share", expanded: false },
    ],
    actions: [{ name: "copy", context: {} }],
    data: { "/share/open": false },
  },
  {
    name: "reminders",
    title: "A select of several",
    description:
      "A select with `multiple`, its values bound: the person adds a day and takes one away with the list open, then sends the days with an action, which the agent reads in the options' order.",
    messages: [
      surface("reminders", { reminders: { days: ["mon", "thu"] } }),
      components("reminders", [
        column("root", ["days", "save"]),
        {
          id: "days",
          component: "Select",
          label: "Reminder days",
          multiple: true,
          values: path("/reminders/days"),
          options: [
            { value: "mon", label: "Monday" },
            { value: "tue", label: "Tuesday" },
            { value: "wed", label: "Wednesday" },
            { value: "thu", label: "Thursday" },
          ],
        },
        {
          id: "save",
          component: "Button",
          label: "Save",
          onPress: event("save", { days: path("/reminders/days") }),
        },
      ]),
    ],
    screen: [{ role: "button", name: "Monday, Thursday Reminder days", expanded: false }],
    steps: [
      { click: { role: "button", name: "Monday, Thursday Reminder days" } },
      { click: { role: "option", name: "Tuesday" } },
      { click: { role: "option", name: "Monday" } },
      { press: "Escape" },
      { click: { role: "button", name: "Save" } },
    ],
    after: [{ role: "button", name: "Tuesday, Thursday Reminder days", expanded: false }],
    actions: [{ name: "save", context: { days: ["tue", "thu"] } }],
    data: { "/reminders/days": ["tue", "thu"] },
  },
  {
    name: "destination",
    title: "A combobox",
    description:
      "A combobox with its value bound: the person types part of a city's name, without its accent, and Enter chooses the first match, which an action then sends.",
    messages: [
      surface("destination", { trip: { city: "lisbon" } }),
      components("destination", [
        column("root", ["city", "book"]),
        {
          id: "city",
          component: "Combobox",
          label: "City",
          value: path("/trip/city"),
          options: [
            { value: "busan", label: "Busan" },
            { value: "lisbon", label: "Lisbon" },
            { value: "osaka", label: "Osaka" },
            { value: "sao-paulo", label: "São Paulo" },
          ],
        },
        {
          id: "book",
          component: "Button",
          label: "Book",
          onPress: event("book", { city: path("/trip/city") }),
        },
      ]),
    ],
    screen: [{ role: "combobox", name: "City", value: "Lisbon", expanded: false }],
    steps: [
      { fill: { role: "combobox", name: "City" }, text: "sao" },
      { see: { role: "option", name: "São Paulo" } },
      { press: "Enter" },
      { click: { role: "button", name: "Book" } },
    ],
    after: [{ role: "combobox", name: "City", value: "São Paulo", expanded: false }],
    actions: [{ name: "book", context: { city: "sao-paulo" } }],
    data: { "/trip/city": "sao-paulo" },
  },
  {
    name: "standings",
    title: "A table",
    description:
      "A table the agent sorted by points, which its header shows, with the points aligned to the end, beside an empty one.",
    messages: [
      surface("standings", {}),
      components("standings", [
        column("root", ["table", "empty"]),
        {
          id: "table",
          component: "Table",
          label: "Standings",
          columns: [
            { key: "team", label: "Team" },
            { key: "points", label: "Points", align: "end" },
          ],
          rows: [
            { id: "lions", cells: ["Lions", "24"] },
            { id: "otters", cells: ["Otters", "19"] },
            { id: "herons", cells: ["Herons", "7"] },
          ],
          sort: { column: "points", direction: "descending" },
        },
        {
          id: "empty",
          component: "Table",
          label: "Fixtures",
          columns: [{ key: "match", label: "Match" }],
          rows: [],
          empty: "No matches are planned.",
        },
      ]),
    ],
    screen: [
      { role: "table", name: "Standings" },
      { role: "columnheader", name: "Points" },
      { role: "cell", name: "Otters" },
      { role: "cell", name: "No matches are planned." },
    ],
    steps: [],
    actions: [],
  },
  {
    name: "library",
    title: "A list from the data model",
    description:
      "A section header, a media card, a thumbnail, and rows drawn from a list in the data model, each reading its own item and sending it with its action.",
    messages: [
      surface("library", {
        books: [
          { id: "dune", title: "Dune", author: "Frank Herbert" },
          { id: "solaris", title: "Solaris", author: "Stanisław Lem" },
        ],
      }),
      components("library", [
        column("root", ["header", "feature", "trailer", "books", "empty"]),
        {
          id: "header",
          component: "SectionHeader",
          title: "Reading",
          description: "Two books on loan",
          icon: "bookmark",
          action: { label: "See all", onPress: event("all") },
        },
        {
          id: "feature",
          component: "MediaCard",
          layout: "horizontal",
          title: "The Left Hand of Darkness",
          alt: "A snowfield under a pale sky",
          ratio: "16:9",
          badge: "New",
          meta: ["Ursula K. Le Guin", "1969"],
          onPress: event("open", { id: "left-hand" }),
        },
        {
          id: "trailer",
          component: "Thumbnail",
          alt: "The trailer of Dune",
          ratio: "16:9",
          badge: "2:35",
          progress: 0.4,
        },
        {
          id: "books",
          component: "List",
          "@catalogId": BASIC,
          children: { componentId: "book", path: "/books" },
        },
        {
          id: "book",
          component: "ListRow",
          title: path("title"),
          description: path("author"),
          chevron: true,
          leading: "book_icon",
          onPress: event("open", { id: path("id") }),
        },
        { id: "book_icon", component: "Icon", name: "file-text", size: "md" },
        {
          id: "empty",
          component: "EmptyState",
          icon: "history",
          title: "Nothing returned yet",
          description: "Books you return show up here.",
          action: "browse",
        },
        {
          id: "browse",
          component: "Button",
          label: "Browse the shelves",
          onPress: event("browse"),
        },
      ]),
    ],
    screen: [
      { role: "heading", name: "Reading" },
      { role: "img", name: "The trailer of Dune" },
      { role: "button", name: "See all" },
      { role: "button", name: "Dune", exact: false },
      { role: "button", name: "Solaris", exact: false },
      { role: "button", name: "Browse the shelves" },
    ],
    steps: [
      { click: { role: "button", name: "Solaris", exact: false } },
      { click: { role: "button", name: "See all" } },
    ],
    actions: [
      { name: "open", context: { id: "solaris" } },
      { name: "all", context: {} },
    ],
  },
  {
    name: "dates",
    title: "Dates, a time and a select",
    description:
      "A date picker, a date range picker, a time picker and a select, each writing what the person picks to the data model.",
    messages: [
      surface("dates", {
        trip: {
          arrival: "2026-03-10",
          stay: { start: "2026-03-10", end: "2026-03-13" },
          checkIn: "14:00",
          city: "",
        },
      }),
      components("dates", [
        column("root", ["arrival", "stay", "checkIn", "city", "go"]),
        {
          id: "arrival",
          component: "DatePicker",
          label: "Arrival",
          value: path("/trip/arrival"),
          min: "2026-03-01",
          max: "2026-03-31",
        },
        { id: "stay", component: "DateRangePicker", label: "Stay", value: path("/trip/stay") },
        // From noon, so that one time alone reads "3:00".
        {
          id: "checkIn",
          component: "TimePicker",
          label: "Check-in",
          value: path("/trip/checkIn"),
          min: "12:00",
          max: "18:00",
        },
        {
          id: "city",
          component: "Select",
          label: "City",
          placeholder: "Choose a city",
          options: [
            { value: "lisbon", label: "Lisbon" },
            { value: "porto", label: "Porto", description: "In the north" },
          ],
          value: path("/trip/city"),
          "@checks": [required("/trip/city", "Choose where you are going.")],
        },
        {
          id: "go",
          component: "Button",
          label: "Continue",
          variant: "primary",
          onPress: event("continue", {
            arrival: path("/trip/arrival"),
            checkIn: path("/trip/checkIn"),
            city: path("/trip/city"),
          }),
        },
      ]),
    ],
    screen: [
      { role: "button", name: "Arrival", exact: false },
      { role: "button", name: "Stay", exact: false },
      { role: "button", name: "Check-in", exact: false },
    ],
    steps: [
      { click: { role: "button", name: "Arrival", exact: false } },
      { click: { role: "button", name: "March 12, 2026", exact: false } },
      { click: { role: "button", name: "Check-in", exact: false } },
      { click: { role: "option", name: "3:00", exact: false } },
      { click: { role: "button", name: "City", exact: false } },
      { click: { role: "option", name: "Porto", exact: false } },
      { click: { role: "button", name: "Continue" } },
    ],
    actions: [
      { name: "continue", context: { arrival: "2026-03-12", checkIn: "15:00", city: "porto" } },
    ],
    data: { "/trip/arrival": "2026-03-12", "/trip/checkIn": "15:00", "/trip/city": "porto" },
  },
  {
    name: "basic",
    title: "The basic catalog in the app's theme",
    description:
      "Components of A2UI's basic catalog beside xds ones: the extension's stylesheet gives them the app's colors, type and spacing.",
    messages: [
      {
        version: "1.0",
        createSurface: { surfaceId: "basic", catalogId: BASIC, dataModel: { note: "" } },
      },
      components("basic", [
        { id: "root", component: "Column", children: ["title", "card", "xds"] },
        { id: "title", component: "Text", text: "Leave a note" },
        { id: "card", component: "Card", child: "form" },
        { id: "form", component: "Column", children: ["note", "send"] },
        { id: "note", component: "TextField", label: "Note", value: path("/note") },
        {
          id: "send",
          component: "Button",
          child: "send_label",
          variant: "primary",
          action: event("send", { note: path("/note") }),
        },
        { id: "send_label", component: "Text", text: "Send" },
        {
          id: "xds",
          component: "Banner",
          "@catalogId": XDS_CATALOG_ID,
          message: "Notes are visible to everyone on the team.",
        },
      ]),
    ],
    screen: [
      { role: "textbox", name: "Note" },
      { role: "button", name: "Send" },
      { role: "status", name: "" },
    ],
    steps: [
      { fill: { role: "textbox", name: "Note" }, text: "Back at three" },
      { click: { role: "button", name: "Send" } },
    ],
    actions: [{ name: "send", context: { note: "Back at three" } }],
    data: { "/note": "Back at three" },
  },
  {
    name: "basic-form",
    title: "The basic catalog drawn with xds: a form",
    description:
      "An agent that knows only A2UI's basic catalog asks for a booking. Its fields, choices, slider, dates, checkbox and button are drawn with the xds components, with their checks.",
    xdsBasic: true,
    messages: [
      basicSurface("basic_form", {
        stay: {
          name: "",
          code: "",
          notes: "",
          nights: 1,
          room: ["double"],
          extras: [],
          guests: 2,
          day: "2026-03-10",
          arrival: "",
          departure: "",
          terms: false,
        },
      }),
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "basic_form",
          components: [
            {
              id: "root",
              component: "Column",
              children: [
                "heading",
                "name",
                "code",
                "nights",
                "notes",
                "room",
                "extras",
                "guests",
                "day",
                "arrival",
                "departure",
                "terms",
                "book",
              ],
            },
            { id: "heading", component: "Text", text: "Book a room" },
            {
              id: "name",
              component: "TextField",
              label: "Name",
              value: path("/stay/name"),
              placeholder: "As on your passport",
              "@checks": [required("/stay/name", "Enter the guest's name.")],
            },
            {
              id: "code",
              component: "TextField",
              label: "Door code",
              value: path("/stay/code"),
              variant: "obscured",
            },
            {
              id: "nights",
              component: "TextField",
              label: "Nights",
              value: path("/stay/nights"),
              variant: "number",
            },
            {
              id: "notes",
              component: "TextField",
              label: "Notes",
              value: path("/stay/notes"),
              variant: "longText",
            },
            {
              id: "room",
              component: "ChoicePicker",
              label: "Room",
              options: [
                { value: "single", label: "Single" },
                { value: "double", label: "Double" },
                { value: "suite", label: "Suite" },
              ],
              value: path("/stay/room"),
            },
            {
              id: "extras",
              component: "ChoicePicker",
              label: "Extras",
              variant: "multipleSelection",
              options: [
                { value: "breakfast", label: "Breakfast" },
                { value: "parking", label: "Parking" },
              ],
              value: path("/stay/extras"),
              "@checks": [required("/stay/extras", "Choose at least one extra.")],
            },
            {
              id: "guests",
              component: "Slider",
              label: "Guests",
              min: 1,
              max: 4,
              steps: 3,
              value: path("/stay/guests"),
            },
            {
              id: "day",
              component: "DateTimeInput",
              label: "Day",
              enableDate: true,
              value: path("/stay/day"),
              min: "2026-03-01",
              max: "2026-03-31",
            },
            {
              id: "arrival",
              component: "DateTimeInput",
              label: "Arrival",
              enableTime: true,
              value: path("/stay/arrival"),
            },
            {
              id: "departure",
              component: "DateTimeInput",
              label: "Departure",
              enableDate: true,
              enableTime: true,
              value: path("/stay/departure"),
            },
            {
              id: "terms",
              component: "CheckBox",
              label: "I accept the terms",
              value: path("/stay/terms"),
              "@checks": [{ condition: path("/stay/terms"), message: "Accept the terms to book." }],
            },
            {
              id: "book",
              component: "Button",
              child: "book_label",
              variant: "primary",
              action: event("book", {
                name: path("/stay/name"),
                room: path("/stay/room"),
                extras: path("/stay/extras"),
                guests: path("/stay/guests"),
                day: path("/stay/day"),
              }),
              "@checks": [
                required("/stay/name", "Enter the guest's name."),
                required("/stay/extras", "Choose at least one extra."),
                { condition: path("/stay/terms"), message: "Accept the terms to book." },
              ],
            },
            { id: "book_label", component: "Text", text: "Book" },
          ],
        },
      },
    ],
    screen: [
      { role: "textbox", name: "Name", value: "", invalid: true },
      { role: "spinbutton", name: "Nights", value: "1" },
      { role: "textbox", name: "Notes", value: "" },
      { role: "radio", name: "Double", checked: true },
      { role: "group", name: "Extras", invalid: true },
      { role: "checkbox", name: "Breakfast", checked: false },
      { role: "slider", name: "Guests", value: "2" },
      { role: "button", name: "Day", exact: false },
      { role: "checkbox", name: "I accept the terms", checked: false },
      { role: "button", name: "Book", disabled: true },
    ],
    steps: [
      { fill: { role: "textbox", name: "Name" }, text: "Ada Lovelace" },
      { clickText: "Suite" },
      { clickText: "Breakfast" },
      { click: { role: "button", name: "Day", exact: false } },
      { click: { role: "button", name: "March 12, 2026", exact: false } },
      { clickText: "I accept the terms" },
      { click: { role: "button", name: "Book" } },
    ],
    after: [
      { role: "textbox", name: "Name", value: "Ada Lovelace", invalid: false },
      { role: "radio", name: "Suite", checked: true },
      { role: "group", name: "Extras", invalid: false },
      { role: "button", name: "Book", disabled: false },
    ],
    actions: [
      {
        name: "book",
        context: {
          name: "Ada Lovelace",
          room: ["suite"],
          extras: ["breakfast"],
          guests: 2,
          day: "2026-03-12",
        },
      },
    ],
    data: {
      "/stay/room": ["suite"],
      "/stay/extras": ["breakfast"],
      "/stay/day": "2026-03-12",
      "/stay/terms": true,
    },
  },
  {
    name: "basic-content",
    title: "The basic catalog drawn with xds: content",
    description:
      "Text, pictures, icons, a card, tabs, a modal, dividers and chips from the basic catalog, drawn with the xds components.",
    xdsBasic: true,
    messages: [
      basicSurface("basic_content", { tags: ["quiet"] }),
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "basic_content",
          components: [
            {
              id: "root",
              component: "Column",
              children: ["host", "card", "tabs", "tags", "divider", "actions"],
            },
            {
              id: "host",
              component: "Row",
              align: "center",
              children: ["host_avatar", "host_words", "host_rule", "host_star"],
            },
            {
              id: "host_avatar",
              component: "Image",
              url: PICTURE,
              variant: "avatar",
              description: "Grace Hopper",
            },
            { id: "host_words", component: "Column", children: ["host_name", "host_note"] },
            { id: "host_name", component: "Text", text: "Grace Hopper" },
            { id: "host_note", component: "Text", text: "Your host", variant: "caption" },
            { id: "host_rule", component: "Divider", axis: "vertical" },
            {
              id: "host_star",
              component: "Icon",
              name: "star",
              "@accessibility": { label: "Favorite host" },
            },
            { id: "card", component: "Card", child: "card_body" },
            { id: "card_body", component: "Column", children: ["card_picture", "card_text"] },
            {
              id: "card_picture",
              component: "Image",
              url: PICTURE,
              description: "The garden room",
              variant: "mediumFeature",
            },
            { id: "card_text", component: "Text", text: "The garden room faces south." },
            {
              id: "tabs",
              component: "Tabs",
              tabs: [
                { title: "Overview", child: "overview" },
                { title: "Rules", child: "rules" },
              ],
            },
            { id: "overview", component: "Text", text: "Check in from three." },
            { id: "rules", component: "Text", text: "No parties after ten." },
            {
              id: "tags",
              component: "ChoicePicker",
              label: "Tags",
              variant: "multipleSelection",
              displayStyle: "chips",
              filterable: true,
              options: [
                { value: "quiet", label: "Quiet" },
                { value: "garden", label: "Garden" },
                { value: "view", label: "Sea view" },
              ],
              value: path("/tags"),
            },
            { id: "divider", component: "Divider" },
            { id: "actions", component: "Row", align: "center", children: ["details", "share"] },
            {
              id: "details",
              component: "Modal",
              trigger: "details_button",
              content: "details_text",
            },
            {
              id: "details_button",
              component: "Button",
              child: "details_label",
              action: event("details"),
            },
            { id: "details_label", component: "Text", text: "House details" },
            { id: "details_text", component: "Text", text: "Towels are in the hall cupboard." },
            {
              id: "share",
              component: "Button",
              child: "share_icon",
              variant: "borderless",
              action: event("share"),
              "@accessibility": { label: "Share" },
            },
            { id: "share_icon", component: "Icon", name: "share" },
          ],
        },
      },
    ],
    screen: [
      { role: "img", name: "Grace Hopper" },
      { role: "img", name: "Favorite host" },
      { role: "img", name: "The garden room" },
      { role: "heading", name: "Grace Hopper", absent: true },
      { role: "tab", name: "Overview", selected: true },
      { role: "button", name: "Quiet", pressed: true },
      { role: "button", name: "Share" },
    ],
    steps: [
      { click: { role: "button", name: "House details" } },
      { see: { role: "dialog", name: "House details" } },
      { press: "Escape" },
      { click: { role: "tab", name: "Rules" } },
      { fill: { role: "searchbox", name: "Tags" }, text: "sea" },
      { click: { role: "button", name: "Sea view" } },
      { click: { role: "button", name: "Share" } },
    ],
    after: [
      { role: "dialog", name: "House details", absent: true },
      { role: "tab", name: "Rules", selected: true },
      { role: "button", name: "Garden", absent: true },
      { role: "button", name: "Sea view", pressed: true },
    ],
    actions: [{ name: "details" }, { name: "share" }],
    data: { "/tags": ["quiet", "view"] },
  },
  {
    name: "extended-components",
    title: "Extended workflow components",
    description:
      "AlertDialog, CodeBlock, Collapsible, CopyButton, DateTimePicker, Fieldset, FormField, TagInput, and CommandPalette.",
    messages: [
      surface("extended", {
        alertOpen: false,
        paletteOpen: false,
        notesOpen: false,
        schedule: "2026-03-10T09:30",
        tags: ["design-systems"],
      }),
      components("extended", [
        column("root", [
          "fieldset",
          "collapsible",
          "code",
          "copy",
          "schedule",
          "tags",
          "alert",
          "palette",
        ]),
        {
          id: "fieldset",
          component: "Fieldset",
          legend: "Release settings",
          description: "Configure the next release.",
          children: ["field"],
        },
        {
          id: "field",
          component: "FormField",
          label: "Channel",
          required: true,
          children: ["field_text"],
        },
        { id: "field_text", component: "Text", text: "stable" },
        {
          id: "collapsible",
          component: "Collapsible",
          title: "Release notes",
          open: path("/notesOpen"),
          children: ["notes_body"],
        },
        { id: "notes_body", component: "Text", text: "Nine new components." },
        {
          id: "code",
          component: "CodeBlock",
          title: "Check",
          language: "sh",
          code: "xds doctor",
          showLineNumbers: true,
          copyable: true,
        },
        {
          id: "copy",
          component: "CopyButton",
          value: "xds doctor",
          label: "Copy CLI command",
          onCopy: event("copied"),
        },
        {
          id: "schedule",
          component: "DateTimePicker",
          label: "Publish window",
          value: path("/schedule"),
        },
        {
          id: "tags",
          component: "TagInput",
          label: "Reviewers",
          values: path("/tags"),
        },
        {
          id: "alert",
          component: "AlertDialog",
          open: path("/alertOpen"),
          title: "Delete workspace?",
          description: "Cannot be undone.",
          tone: "danger",
          onConfirm: event("confirmed"),
        },
        {
          id: "palette",
          component: "CommandPalette",
          "@catalogId": XDS_POINTER_CATALOG_ID,
          open: path("/paletteOpen"),
          label: "Quick actions",
          commands: [{ id: "doctor", label: "Run doctor" }],
          onSelect: event("command"),
        },
      ]),
    ],
    screen: [
      { role: "button", name: "Release notes", expanded: false },
      { role: "button", name: "Copy CLI command" },
    ],
    steps: [
      { click: { role: "button", name: "Release notes" } },
      { click: { role: "button", name: "Copy CLI command" } },
    ],
    after: [{ role: "button", name: "Release notes", expanded: true }],
    actions: [{ name: "copied" }],
    data: { "/notesOpen": true },
  },
];
