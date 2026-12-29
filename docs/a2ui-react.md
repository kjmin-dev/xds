# A2UI for React

An agent that answers with a form instead of a paragraph can send the app an [A2UI](https://a2ui.org/) surface: a description of the form, which the app draws with its own components. `@xds/a2ui-react` lets a React app draw those surfaces with the xds components, in its own theme. The design behind it is in [the A2UI extension](a2ui.md).

`@xds/a2ui-react` is an [extension](library.md#extensions) of the web channel, and has `preview` stability while A2UI's React renderer is 0.x. Every release publishes it with the web packages, at their version, after they are published, under `latest`, and only once its consumer check passes.

| Part | Contents |
| --- | --- |
| The catalogs | Three JSON documents an agent writes its messages from, one per set of clients, generated from the component contract |
| `@xds/a2ui-react` | The xds components of `@xds/react` registered under the catalogs' names, A2UI's basic catalog with its components drawn by xds, the stylesheet that puts A2UI's own components in the app's theme, and the recorded cases at `./preview` |
| `xds a2ui catalog` | The catalogs on the command line, and as the `a2ui_catalog` tool of `xds mcp` |
| `xds a2ui validate`, `xds a2ui examples` | [The check of what an agent wrote](#check-what-an-agent-wrote), and example streams that pass it |
| `mcp-app.html`, `@xds/a2ui-react/mcp-app` | [The surfaces as an MCP App](#an-mcp-app): one page a server serves, which `xds a2ui mcp-app` writes |

## The catalogs

A catalog lists the components an app can draw, with their options. Each one's ID is the address it is served at:

| Catalog | ID | Components |
| --- | --- | --- |
| xds | `https://xds.studiocyf.app/a2ui/v1/catalog.json` | The <!-- a2ui:core-count -->86<!-- /a2ui --> components every client has |
| xds for pointers | `https://xds.studiocyf.app/a2ui/v1/pointer.json` | <!-- a2ui:pointer-names -->CommandPalette, Drawer, HoverCard, Kbd, ScrollArea, Toolbar, Tooltip and TreeView<!-- /a2ui --> |
| xds for touch | `https://xds.studiocyf.app/a2ui/v1/touch.json` | <!-- a2ui:touch-names -->BottomSheet<!-- /a2ui --> |

A component's props are its names in the contract: its variants, sizes and tones as enumerations, its flags as booleans, and its fields, with a few props the contract leaves to each client's code, such as a Button's `label` and `onPress`. Each component's description is its purpose, and the catalog's instructions tell the agent how to lay the components out and what each one's accessibility asks of it. <!-- a2ui:omitted-names -->AppShell, Breadcrumb, Fab, FileUpload, Menubar, NavigationRail, PullToRefresh, Sidebar, Skeleton, Splitter, SwipeableRow, TabBar, Toast, ToastQueue, TopBar and WheelPicker<!-- /a2ui --> are in no catalog. Each is the app's own: its navigation and the layout of its panes, what it says of its own work, and the files on a person's device. The contract says why for each (`a2ui.omit`).

The catalogs have no rows, columns or functions: a surface mixes catalogs, and takes `Row`, `Column`, `List` and functions such as `required` from A2UI's basic catalog. The instructions tell the agent to.

`xds a2ui catalog` lists a catalog's components, and with `--json` prints the document to give an agent:

```sh
xds a2ui catalog --json > catalog.json
xds a2ui catalog pointer
```

The path of each ID carries the version, `v1`, which changes only when a component, an option or a value is removed or renamed, as [the version policy](library.md#what-counts-as-breaking) counts breaking changes for the contract.

## Install

```sh
npm install @xds/a2ui-react @xds/react @a2ui/react @a2ui/web_core zod
```

`@xds/react`, `@a2ui/react`, `@a2ui/web_core`, `zod` and React are peers: the app has its own, and the package asks for no other. It was checked with `@a2ui/react` 0.17.1 and `@a2ui/web_core` 0.18.0, which draw A2UI 1.0.

## Draw an agent's surfaces

Import the stylesheets once, register the catalogs with A2UI's `MessageProcessor` beside its basic catalog, and draw each surface with `A2uiSurface`:

```tsx
import "@xds/react/styles.css";
import "@xds/a2ui-react/styles.css";
import { A2uiSurface } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { xdsCatalog, xdsPointerCatalog } from "@xds/a2ui-react";

const processor = new MessageProcessor([basicCatalog, xdsCatalog, xdsPointerCatalog], (action) =>
  agent.send(action),
);
// For each message the agent sends:
processor.processMessages([message]);

function Surface({ id }: { id: string }) {
  const surface = processor.model.surfacesMap.get(id);
  return surface ? <A2uiSurface surface={surface} /> : null;
}
```

The touch catalog is for clients with a touch screen. Its BottomSheet has no web implementation, so a web app does not register it, and the agent, told which catalogs the app has, does not use it.

- **Values.** A component that a person changes reads its value from a path in the surface's data model and writes it back there: a field's `value`, a Switch's `checked`, a Chip's `selected`, a Dialog's `open`, an Accordion's `expanded`.
- **Actions.** A Button's `onPress`, a Menu item's `onSelect` and every other action send an event to the agent with the context it names. An event that has a value, such as which menu item of a SplitButton was chosen or the order of a SortableList after a move, writes it first to the path of the prop the catalog names (`chosenId`, `items`), and the context reads it there. A Menu's trigger opens the menu, so the agent gives it no action of its own.
- **Lists.** A Table's `rows` and the `options` of a Select or a Combobox are a list or a path to one: `"rows": {"@path": "/orders"}`. The agent sends the list in `updateDataModel` and replaces it there, without sending the component again. A Table's `sort`, `selectedRows` and `page` are bound the same way: a press on a sortable header, a row's checkbox or a page writes to the path, and sends `onSortChange`, `onSelectedRowsChange` or `onPageChange` where the agent gave one. The agent sorts and pages its own rows; the Table shows what it is given.
- **Checks.** A field shows the message of a failing check as its error, and a Button with checks is disabled while one fails, as A2UI's own Button is.
- **Theme.** The components take the app's theme, its mode and its `Defaults`, as everywhere else: an agent chooses a variant, never a color.

### Tell the agent what the app draws

An agent can be told the catalogs by their IDs, or sent the documents. `xdsRendererCapabilities` is the renderer's capabilities with the xds catalogs inline as the documents an agent is prompted with:

```tsx
import { xdsRendererCapabilities } from "@xds/a2ui-react";

agent.connect(xdsRendererCapabilities(processor, { versions: ["v1.0"], includeInlineCatalogs: true }));
```

The agent then writes for the catalogs of the package the app installed, not for a newer document at the same address, and it gets an extended or a narrowed catalog, whose ID is the app's own and is served nowhere. The renderer's own `getRendererCapabilities` writes each catalog back from the components registered under it, which leaves out what each component is for.

### Project-defined visual variants

The published `xdsCatalog` (`https://xds.studiocyf.app/a2ui/v1/catalog.json`) and `xdsPointerCatalog` (`https://xds.studiocyf.app/a2ui/v1/pointer.json`) never change their built-in variant or tone enums. When an app exports custom `Button` / `IconButton` / `Text` / `Card` / `Chip` variants or `Badge` / `Banner` tones with `xds export-variants`, create an application-owned extended core catalog with `extendXdsCatalog({ catalogId, extensionId, variants, badgeTones, bannerTones, textVariants, cardVariants, chipVariants })`, and for custom pointer-only `Tooltip` variants use `extendXdsPointerCatalog({ catalogId, extensionId, tooltipVariants })`:

```tsx
import { MessageProcessor } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { extendXdsCatalog, xdsPointerCatalog } from "@xds/a2ui-react";
import { buttonVariants } from "./variants";

const shopCatalog = extendXdsCatalog({
  catalogId: "https://shop.example.com/a2ui/v1/catalog.json",
  extensionId: "shop",
  variants: buttonVariants,
});

const processor = new MessageProcessor([basicCatalog, shopCatalog.catalog, xdsPointerCatalog], (action) =>
  agent.send(action),
);
```

Export the matching catalog JSON for the agent with `xds a2ui catalog --variants xds.variants.json --catalog-id https://shop.example.com/a2ui/v1/catalog.json --json` (or `xds a2ui catalog pointer --variants xds.variants.json --catalog-id https://shop.example.com/a2ui/v1/pointer.json --json` for custom `Tooltip` variants). Built-in catalog IDs under `https://xds.studiocyf.app/a2ui/` are rejected so agents never confuse an extended catalog with the shared xds catalog.

### Sub-catalogs

When an agent only needs a handful of components, narrow the catalog to keep prompts small while preserving schema validation and matching React implementations:

```tsx
import { MessageProcessor } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { subsetXdsCatalog } from "@xds/a2ui-react";

const approvalCatalog = subsetXdsCatalog({
  components: ["Card", "Text", "Button"],
  catalogId: "https://app.example.com/a2ui/v1/approval.json",
});

const processor = new MessageProcessor([basicCatalog, approvalCatalog.catalog], (action) =>
  agent.send(action),
);
```

`subsetCatalogDocument(document, components, catalogId?)` clones and filters a catalog document on its own (pruning `components`, keeping only the definitions those components use, trimming `## Accessibility` bullets in `instructions`, and recording `x-xds-subset`). Pass `base: extendedCatalog` to `subsetXdsCatalog` to narrow an extended catalog from `extendXdsCatalog`. Export the matching JSON from the CLI with `xds a2ui catalog --only Card,Text,Button --catalog-id https://app.example.com/a2ui/v1/approval.json --json`.

## Check what an agent wrote

`xds a2ui validate` reads the messages an agent wrote and says what an app would refuse and what breaks a rule of the design system, each with a path into the messages and what to write instead. It needs no project and no network: the catalogs are compiled into `xds`.

```sh
xds a2ui validate surface.json
my-agent --dry-run | xds a2ui validate - --json --strict
```

| Finding | Example |
| --- | --- |
| An error: the renderer would refuse the message, or draw nothing for it | A component no catalog has (with the catalog that has it, when one does), a prop the component does not take, a child that is not there, a surface with no `root` |
| A warning: it draws, and it is not what the design system asks | Two `primary` Buttons in one view, a SegmentedControl with seven options, a Switch whose `checked` is a literal and has no action, so that nobody can turn it, a SplitButton whose `onSelect` has no path for the item that was chosen |

`xds a2ui examples --json` prints streams that pass, the [recorded cases](#the-recorded-cases), to put beside a catalog in a prompt; `--only Table,Select` keeps those that draw one of the components. Both are tools of `xds mcp` too (`a2ui_validate`, `a2ui_examples`), so an agent that writes surfaces can check its own. [The CLI's page](cli.md#xds-a2ui-validate-file) lists the findings.

## An MCP App

An [MCP App](https://github.com/modelcontextprotocol/ext-apps) is a page a server gives a host, which the host draws in a frame beside a tool's result. `@xds/a2ui-react` ships one that draws A2UI surfaces with the xds components, so a server whose tools answer with A2UI messages has its interface without writing one.

```sh
npm install @xds/a2ui-react
xds a2ui mcp-app --only Card,Text,Button --title "Approval" --out approval.html
```

The page is the package's `mcp-app.html` with the app's options written into it: the app, the renderer and the stylesheets in one document, since a host draws an app in a sandbox and fetches nothing the page names. The server serves it as a resource of type `text/html;profile=mcp-app` and names it in a tool's `_meta.ui.resourceUri`. That tool, and the tools a surface's actions call, answer with the messages as a resource, as [A2UI's guide](https://a2ui.org/guides/a2ui-in-mcp-apps/) carries them:

```json
{
  "content": [
    {
      "type": "resource",
      "resource": {
        "uri": "a2ui://approval",
        "mimeType": "application/a2ui+json",
        "text": "[{\"version\":\"1.0\",\"createSurface\":{…}},{\"version\":\"1.0\",\"updateComponents\":{…}}]"
      }
    }
  ]
}
```

What the app does in the host, by the MCP Apps specification of 2026-01-26:

| When | The app |
| --- | --- |
| It is drawn | Sends `ui/initialize`, takes the host's capabilities and context from the answer, then sends `ui/notifications/initialized`. It sends nothing else first |
| The host sends a tool's result (`ui/notifications/tool-result`) | Draws the A2UI messages in it: a resource of type `application/a2ui+json`, or `structuredContent.a2uiMessages`, or JSON in a text block. Messages the renderer refuses are reported (`onError`, and `notifications/message` where the host takes logs), and the next ones are still drawn |
| A person presses a button | Calls the tool the action names, with the action's context as its arguments (`tools/call`), and draws the messages in the result. Where the host passes no tool calls on (`hostCapabilities.serverTools`), the action goes into the conversation instead, as a `ui/message` whose text is `{"a2uiAction": …}`. `actions` (`--actions`) chooses one way for every host |
| The host's context changes | Takes its `theme`, and its `locale` for the components' own labels and the direction they are laid in. It leaves room at the edges a host asks to be kept clear (`safeAreaInsets`). `contrast`, `density` and `dir` are keys of xds's own, for a host that knows it draws xds. The host's style variables are not applied: the app is in the theme its stylesheet has |
| The surfaces change size | Sends `ui/notifications/size-changed`, each size once, so the host can fit the frame |
| The host asks (`ping`, `ui/resource-teardown`) | Answers, and answers a request it does not know with JSON-RPC's error for one |

It hears only the window that embeds it.

For a tool an action calls to be the app's and not the model's, the server declares it with `_meta.ui.visibility: ["app"]`. The action's name is the tool's name, so an agent that writes `"event": {"name": "approve_order"}` is naming a tool of the server that prompted it.

An app with a bundler of its own mounts the same thing from `@xds/a2ui-react/mcp-app`, and bundles it into one file itself (`xds a2ui mcp-app --template` writes the page to start from):

```tsx
import "@xds/react/styles.css";
import "@xds/a2ui-react/styles.css";
import { mountXdsMcpApp } from "@xds/a2ui-react/mcp-app";

const container = document.getElementById("xds-mcp-app");
if (container) mountXdsMcpApp(container, { only: ["Card", "Text", "Button"], actions: "tool" });
```

`mountXdsMcpApp` is the app of the whole document: it also puts the theme and the language on the document's root, where a dialog or a menu drawn outside the app's element finds them. `<XdsMcpApp />` is the same inside a React tree, and leaves the document alone unless `ownsDocument` is set. Both take `only`, `catalogId`, `baseCatalog`, `actions`, `initialMessages`, `initialContext`, `transport`, `targetOrigin`, `onAction` and `onError`. `McpAppBridge`, `extractA2uiMessages` and `extractHostContext` are the protocol without the drawing, for a host bridge of the app's own.

## An agent that knows only the basic catalog

An agent written for A2UI's basic catalog names its components, `Button`, `TextField` or `ChoicePicker`, under the basic catalog's ID, and knows nothing of xds. `xdsBasicCatalog` is that catalog, with the same ID, document and functions, with its components drawn by the xds components wherever xds has one. The agent's messages and the checks they pass do not change; only what draws them does. Register it in place of `basicCatalog`, never beside it, since both have the basic catalog's ID:

```tsx
import { xdsBasicCatalog, xdsCatalog, xdsPointerCatalog } from "@xds/a2ui-react";

const processor = new MessageProcessor([xdsBasicCatalog, xdsCatalog, xdsPointerCatalog], (action) =>
  agent.send(action),
);
```

| Basic component | Drawn with |
| --- | --- |
| `Text` | Text: `body` as `body`, `caption` as `footnote` in the secondary tone. Inside a Button it is the button's label |
| `Button` | Button: `default` as `secondary`, `primary` as `primary`, `borderless` as `ghost`, with its child as the label. Disabled while a check fails |
| `TextField` | TextField: `longText` as `multiline`, `number` as a number input, `obscured` as a password input |
| `CheckBox` | Checkbox, with the message of a failing check under it |
| `ChoicePicker` | RadioGroup for one choice, a group of Checkbox for several, a ChipBar of Chip with `chips`, and a SearchField that filters the options with `filterable` |
| `Slider` | Slider, showing its value. `steps` becomes the size of one step |
| `DateTimeInput` | DatePicker for a date. A time, or a date and a time, is the field's native input, as A2UI's is: the contract has no time picker |
| `Card`, `Divider`, `Tabs` | The component of the same name. A Tabs shows the selected tab's child under the row |
| `Modal` | Dialog, opened by any press inside the trigger, and titled by the agent's accessible name or, without one, by the label of the control pressed. Escape and the scrim close it |
| `Icon` | Icon: each of the basic catalog's 59 names has an xds icon. A drawing given as `svgPath` is not drawn |
| `Image` | Avatar for `avatar`, and Thumbnail for the others: square for `icon` and `smallFeature`, 16:9 for the rest. Its address is checked as A2UI's own Image checks it |
| `Row`, `Column`, `List`, `Video`, `AudioPlayer` | A2UI's own, in the app's theme (below) |

`fit` and the components' `weight` other than as a share of a row or a column are the parts of the basic catalog this leaves out. A Text renders Markdown only when the app gives A2UI's `MarkdownComponentContext` a component for it, as A2UI's own Text needs.

## A2UI's components in the app's theme

An agent may also draw A2UI's basic components, and a surface always has its rows and columns. Those are A2UI's own, styled by `--a2ui-*` custom properties. `@xds/a2ui-react/styles.css` sets them from the xds tokens, so they take the app's colors, type, spacing and radii in both modes, and under a theme applied to part of the page.

The stylesheet does two more things, both because A2UI's own defaults are not in a cascade layer while the xds stylesheet is:

- It sets the page's `color-scheme` again from `data-theme`, which A2UI's defaults would otherwise hold to the system's mode.
- It gives the basic components' buttons and fields the page's font, which the xds stylesheet gives only to its own elements.

Import it after `@xds/react/styles.css`. An app that sets one of the `--a2ui-*` properties itself does it after this stylesheet.

## The recorded cases

`@xds/a2ui-react/preview` holds <!-- a2ui:case-count -->34<!-- /a2ui --> recorded cases. Each one is the messages an agent sends, what a person does, and what should follow: the actions the agent gets back, the values the data model holds, and what is on screen. Between them they draw every component of the web catalogs and every basic component xds draws. They are data, a file each in `a2ui/cases`, which names no framework: a client that gets the extension replays the same streams.

<!-- a2ui:cases -->
| Case | What it shows |
| --- | --- |
| `accent` | Swatches update the opaque sRGB color in the data model. |
| `basic` | Components of A2UI's basic catalog beside xds ones: the extension's stylesheet gives them the app's colors, type and spacing. |
| `basic-content` | Text, pictures, icons, a card, tabs, a modal, dividers and chips from the basic catalog, drawn with the xds components. |
| `basic-form` | An agent that knows only A2UI's basic catalog asks for a booking. Its fields, choices, slider, dates, checkbox and button are drawn with the xds components, with their checks. |
| `booking` | Fields bound to the data model, a check that holds the button back until the name is given, and the form's values sent with the action. |
| `choices` | Lists and menus whose items send one action between them. Each writes the id of the item that was chosen to the path the agent bound, and the action's context reads it. |
| `confirm` | A dialog the agent opens with a bound flag, which the person closes with Escape: the flag is written back and the dialog's close action is sent. |
| `conversation` | What a person does with an agent's answer: opens how it was reached, looks at another branch and rates it, then takes away an attachment and types a mention. Each is written to the data model before its action is sent. |
| `dates` | A date picker, a date range picker, a time picker and a select, each writing what the person picks to the data model. |
| `destination` | A combobox with its value bound: the person types part of a city's name, without its accent, and Enter chooses the first match, which an action then sends. |
| `drawer` | A pointer panel closes through its bound open state and sends its close action. |
| `edit-cells` | A table whose cells can be edited. The cell and its new text are written to the data model, and the agent, which keeps the rows, sends them with the text in them. |
| `extended-components` | AlertDialog, CodeBlock, Collapsible, CopyButton, DateTimePicker, Fieldset, FormField, TagInput, and CommandPalette. |
| `filters` | Choices a person can take away again. Each field that is cleared writes an empty text, an empty list or, for a range, nothing to its path. Options are listed under their group, and one that cannot be chosen is shown with why. |
| `label-issue` | A field that offers to make a label of what was typed, and a slider that tells the agent once the person is done with it. What was typed is written to a path before its action is sent. |
| `library` | A section header, a media card, a thumbnail, and rows drawn from a list in the data model, each reading its own item and sending it with its action. |
| `links` | A link that sends an action, an external one that opens its address in a new tab, and a disabled one. |
| `order` | Text, a badge, a progress bar, a row with an avatar and a banner whose button and dismiss button send actions. |
| `orders` | A table whose rows and a select whose options are lists in the data model, which the agent replaces without sending either again. A press on a sortable header and a selected row are written to the paths the agent bound, and reach it as actions. |
| `reminders` | A select with `multiple`, its values bound: the person adds a day and takes one away with the list open, then sends the days with an action, which the agent reads in the options' order. |
| `reorder` | A sortable list whose items are in the data model. A move writes them there in the new order, with whatever else the agent keeps in them, and the action's context has them. |
| `results` | A pagination bound to the data model: the steps and the pages write the page to show, which the agent reads to send the next results. |
| `reviews` | A rating and a paged report bind their values to the surface data model. |
| `ring-and-toggles` | A determinate circular progress ring and a formatting toggle group bound to the data model. |
| `settings` | Tabs, a segmented control, a switch, chips and an accordion that write what the person chooses, and a search field that sends its query. |
| `share` | A popover beside the button that opens it, its open flag bound: the person opens it, sees what it holds, and closes it with Escape, and the flag is written back each time. |
| `standings` | A table the agent sorted by points, which its header shows, with the points aligned to the end, beside an empty one. |
| `structured-inputs` | Independent choices, an empty numeric value, a leading-zero code, and explicit flow steps bound to the model. |
| `tier1-components` | ButtonGroup, Calendar, DescriptionList, InputGroup, Meter, Sparkline, SplitButton, StatCard, StatusDot, and Timeline. |
| `tier2-data-viz` | BarList, Chart, and Tracker rendered from semantic design tokens. |
| `tier3-ai-primitives` | Conversation, Message, Reasoning, ToolCall, AgentApproval, DiffView, Sources, and PromptInput rendered from semantic design tokens. |
| `tier4-components` | Stack, AspectRatio, NativeSelect, Spoiler, FormWizard, SortableList, Lightbox, Tour, ScrollArea, and Toolbar rendered from semantic design tokens. |
| `toolbar` | An icon button with a count, a toggle, a menu that opens from a button and sends the item chosen, and a tooltip and a tree from the pointer catalog, the tree writing what is open and chosen to the data model. |
| `tour` | A walk through a screen, over it. Its step and whether it is open are bound, and finishing it sends its action. |
<!-- /a2ui -->

<!-- demo: a2ui -->

`<Preview name="booking" onAction={...} />` replays one case, or all of them without a name. No agent and no model stand behind them.

## How it is checked

- **The catalogs.** `mise run check:generated` fails when a document is older than the contract. A test validates each document against A2UI's own definition of a catalog, loads it into the renderer's core and checks that the core writes it back unchanged.
- **The basic catalog.** Tests check that every icon name of the basic catalog has an xds icon, and that xds draws every basic component but the layouts and the players, so a release of the renderer that changes the basic catalog fails them.
- **The cases.** The package's browser tests replay every case through the renderer, in Google Chrome, and check what is on screen, the actions sent and the data model.
- **The MCP App.** The package's browser tests run the app against a host that holds it to the MCP Apps specification: every message is checked for its shape and its place in the conversation, and the host sends nothing before the app is initialized. `mise run check:a2ui-react` then runs the published page in the host of the specification's own SDK (`AppBridge`), in a sandboxed frame, through a tool's result, a press and the tool call that follows.
- **The validator.** The CLI's tests ask that `xds a2ui validate` finds nothing in any recorded case, and one fixture catalog is narrowed by the CLI and by the package and compared.
- **A consumer.** `mise run check:a2ui-react` packs the package with `@xds/react`, installs them with npm in a new React app outside the repository, and compares every case there, pixel by pixel, with the same case drawn from the sources, at a desktop and a phone width in both color modes. CI runs it for every change that can reach it.
