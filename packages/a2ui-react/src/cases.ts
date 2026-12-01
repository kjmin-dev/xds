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
  | { hover: Target };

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

export const CASES: readonly Case[] = [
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
      { fill: { role: "textbox", name: "Search settings" }, text: "fonts" },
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
    name: "toolbar",
    title: "A menu and a tooltip",
    description:
      "An icon button with a count, a toggle, a menu that opens from a button and sends the item chosen, and a tooltip from the pointer catalog.",
    messages: [
      surface("toolbar", { pinned: false, unread: 3 }),
      components("toolbar", [
        row("root", ["inbox", "pin", "share", "menu"]),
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
    ],
    steps: [
      { click: { role: "button", name: "Pin" } },
      { click: { role: "button", name: "More actions" } },
      { click: { role: "menuitem", name: "Delete" } },
      { hover: { role: "button", name: "Share" } },
    ],
    after: [
      { role: "button", name: "Pin", pressed: true },
      { role: "tooltip", name: "Share", exact: false },
    ],
    actions: [
      { name: "pin", context: { pinned: true } },
      { name: "delete", context: {} },
    ],
    data: { "/pinned": true },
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
    title: "Dates and a select",
    description:
      "A date picker, a date range picker and a select, each writing what the person picks to the data model.",
    messages: [
      surface("dates", {
        trip: { arrival: "2026-03-10", stay: { start: "2026-03-10", end: "2026-03-13" }, city: "" },
      }),
      components("dates", [
        column("root", ["arrival", "stay", "city", "go"]),
        {
          id: "arrival",
          component: "DatePicker",
          label: "Arrival",
          value: path("/trip/arrival"),
          min: "2026-03-01",
          max: "2026-03-31",
        },
        { id: "stay", component: "DateRangePicker", label: "Stay", value: path("/trip/stay") },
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
          onPress: event("continue", { arrival: path("/trip/arrival"), city: path("/trip/city") }),
        },
      ]),
    ],
    screen: [
      { role: "button", name: "Arrival", exact: false },
      { role: "button", name: "Stay", exact: false },
    ],
    steps: [
      { click: { role: "button", name: "Arrival", exact: false } },
      { click: { role: "button", name: "March 12, 2026", exact: false } },
      { click: { role: "button", name: "City", exact: false } },
      { click: { role: "option", name: "Porto", exact: false } },
      { click: { role: "button", name: "Continue" } },
    ],
    actions: [{ name: "continue", context: { arrival: "2026-03-12", city: "porto" } }],
    data: { "/trip/arrival": "2026-03-12", "/trip/city": "porto" },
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
];
