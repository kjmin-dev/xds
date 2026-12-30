# The A2UI extension

This is the design of the first [extension](library.md#extensions) of the library, the component contract as a catalog that an agent can draw from over [A2UI](https://a2ui.org/), and the record of its work. Phases A0 to A4 are built: the catalogs, `xds a2ui catalog`, `@xds/a2ui-react` with its cases and its consumer check, its job on the release train, and A2UI's basic catalog drawn with the xds components. Every release since 0.2.0, of 2026-12-02, has published the package. Phases A5 to A9 followed on 2026-12-11, and are in [What A5 to A9 found](#what-a5-to-a9-found): the app that draws surfaces inside an MCP Apps host keeps to that specification, an agent's messages can be checked from the command line, a list or a table can come from the data model, and the cases and the views are a file each. How an app uses it is in [A2UI for React](a2ui-react.md).

An agent that answers with a form instead of a paragraph sends the app a description of the form, and the app draws it with its own components. A2UI is the format of that description. What an agent may name in it is a catalog: the components an app can draw, with their options. A renderer applies the agent's messages and draws each named component with the implementation the app registered for it.

xds takes one of those two halves. The renderers are A2UI's, and they take a catalog from the app. A catalog is what xds already has: [the contract](../design/components.json) gives <!-- a2ui:contract-count -->111<!-- /a2ui --> components the same names and options on every client that has them. So the extension is the contract written as a catalog, and the components registered under its names. xds writes no renderer.

## What exists

Checked on 2026-12-01 against the pages under [Sources](#sources).

| Subject | State |
| --- | --- |
| The specification | v1.0 is current, and its page was last updated on 2026-06-08. It removed the `theme` property: color, type and spacing are the host's, and an agent chooses among semantic values such as a button's `variant` |
| A catalog | A JSON Schema document with a `catalogId`, `components`, `functions` and optional `instructions` for the agent. The guide says to version the path of its URI on a breaking change. One surface may mix catalogs, each component naming its own with `@catalogId` |
| The React renderer | `@a2ui/react` 0.16.1, for v0.9 to v1.0, with React 17 to 19 and `zod` as peers. An app writes implementations with `createComponentImplementation`, collects them in a `Catalog` and gives it to the `MessageProcessor`. The basic catalog's components are custom elements styled through `--a2ui-*` CSS variables. Whether an app may register its own implementation of one of them is not documented. 0.17.0, with `@a2ui/web_core` 0.17.0, followed on 2026-12-01, and A2 is built on it |
| Other official renderers | Lit and Angular; Flutter (`a2ui_flutter`, at v1.0), which takes a `CatalogImplementation`; SwiftUI; Jetpack Compose (`androidx.a2ui.compose`), on Android and at v0.9.1 |
| Clients without an official renderer | Solid, Vue, Svelte, React Native and GPUI. The ecosystem page lists community renderers for Svelte and Compose Multiplatform at v1.0, for Vue at v0.9 and for React Native at v0.8, and none for Solid or in Rust |
| A precedent | `material3-expressive-a2ui` puts a design system's components behind A2UI on `@a2ui/web_core`, and can be registered with `@a2ui/react` as a catalog |
| Listing | The ecosystem page has a table of catalogs, with one entry, and one submission process for renderers, libraries and tools |
| MCP Apps | A2UI's web renderers run inside an MCP App, where "your embedded bundle can register any custom catalog". The roadmap calls MCP Apps its first focus for distribution |

## Decisions

| Question | Decision | Reason |
| --- | --- | --- |
| What xds builds | Catalogs and their implementations. No renderer | A2UI maintains the renderers and will keep adding to them. What only xds can supply is its own components under stable names |
| Where it lives | In this repository, under `@xds`, on the release train | It is built from the contract and the components, and changes when they do |
| Parity | An [extension](library.md#extensions), outside the component contract | A client can have it only where a renderer exists |
| First client | React | It has the official renderer, it is the default client of `xds create`, and the documentation site already draws live examples with it |
| Upkeep | The current version of the specification, for at least six months after the first release | The renderer is 0.x, and v1.0 renamed keys and envelopes of v0.9.1 |

## What A0 found

Each question of A0 was answered in Google Chrome with `@a2ui/react` and `@a2ui/web_core` 0.17.0.

| Question | Answer |
| --- | --- |
| One xds component from a stream | It works. `Catalog.fromJson` turns a catalog document into the schemas the renderer binds, and `createComponentImplementation` takes each with a view that draws the `@xds/react` component. A dynamic value bound to a path gets a setter (`setValue`, `setChecked`), an action becomes a function, and a list of children becomes their IDs. The React context reaches a child drawn with `buildChild`, so a Menu or a Tooltip around a Button drawn by the renderer opens from it. An item of a list whose schema is `oneOf` or `anyOf` is not resolved, so a Menu's separator is an item with `"separator": true` rather than a string. A component's ID must be a Unicode identifier (UAX #31): `menu_button`, not `menu-button` |
| An app's implementations under the basic catalog's ID | It works. `basicCatalog.withEntries` keeps the basic catalog's ID, and an app's React implementation of `Text` drew in place of A2UI's, inside A2UI's own `Column`. A4 can be built |
| The `--a2ui-*` variables | 139 custom properties, from `--a2ui-color-primary` and `--a2ui-spacing-m` to one group per component. Their defaults are a stylesheet the renderer adopts into the document, outside any cascade layer and with no specificity (`:where(:root)`), in `light-dark()`. The same stylesheet sets `color-scheme: light dark`, which wins over the published library's own rule for `data-theme`, since that one is in a cascade layer: the extension's stylesheet sets the mode again. The basic components draw in the light DOM, so their buttons and fields keep the browser's font unless the page resets them |
| What the renderer adds to a bundle | A Vite production build of a React app is 67.6 KB, compressed with gzip. The renderer with the xds catalog adds 107.6 KB, and A2UI's basic catalog 30 KB more |

## What the extension is

1. **The xds catalog.** A catalog document generated from the contract.
2. **Its implementations.** On a client, the xds components registered under the catalog's names with that client's renderer.
3. **The theme on the basic catalog.** An agent that knows only A2UI's basic catalog draws A2UI's own components. The extension sets the renderer's style variables from the theme's tokens, so that those surfaces carry the app's theme too.
4. **Tools.** `xds a2ui catalog` prints the catalog, and the MCP server offers the same, so a coding agent that writes an A2UI agent reads the catalog the way it reads tokens today.

It is not a renderer, a transport or an agent. The app keeps its own connection to its agent and hands the messages to the renderer.

## Which clients

A client has the extension when a renderer that xds does not maintain draws an app's catalog there, at the current version of the specification.

| Client | Renderer | The extension |
| --- | --- | --- |
| React | Official, at v1.0 | First |
| Flutter | Official, at v1.0 | When someone asks: the condition holds |
| SwiftUI | Official. The examples of A2UI's page on catalogs are written for v1.0, and the ecosystem page names no version for it | When someone asks, once its renderer is seen to draw an app's catalog at v1.0, as A0 saw React's |
| Compose | Official on Android at v0.9.1. A community one, multiplatform, at v1.0 | Waits for an official renderer at v1.0 |
| Solid, Vue, Svelte | None official | Waits. A community renderer would be a dependency xds follows on its users' behalf |
| React Native | A community one, at v0.8 | Waits |
| GPUI | None | Waits |

The table is published with the extension and says `preview` or `stable` per client, as [the library design](library.md#extensions) asks.

## The xds catalog

The catalog is generated from `design/components.json`, and `mise run check:generated` fails when it is stale.

- **Descriptions.** A component's `purpose` and `accessibility` become its description and the catalog's `instructions`, so the rule that `primary` is used once per view reaches an agent as it reaches a person.
- **Options.** Variants, sizes and tones become enumerations, and flags become booleans.
- **What the contract lacks.** It does not say what type a field has, which props take a child, or which callback is an action. Each component gains an `a2ui` entry that types its props (a string, a list of items, a child, an action), names the value a person changes, which the renderer binds both ways (or the two a component may change, as a Select changes `value` or, with `multiple`, `values`), and says what the component does while a check fails: show the message as its error, as a field does, or be disabled, as a Button is. The React implementations, which pass the resolved props to the components, check the entries against the React library's types. A component either has an entry or says why it stays out: a Toast or a Skeleton is the app's, not an agent's, and a Sidebar, a TopBar or a TabBar is the app's own navigation.
- **What an action says.** An event of the contract may have a value: the `id` of the item that was chosen, the order after a move. An action of A2UI has none, so its entry names the prop that holds it (`carries`), and the component writes the value to the path the prop is bound to before it sends the action, whose `context` reads it. Where the contract has no such prop, the entry adds one that the component writes and does not show, such as a SplitButton's `chosenId`. The generator refuses an action that leaves its event's value out, and `xds a2ui validate` warns of a surface that binds no path for it.
- **Lists from the data model.** A prop that is a list of plain values (a Table's `rows`, the `options` of a Select or a Combobox) or an object of them (a Table's `sort`) may say `bind` in its entry, and its schema then takes the list itself or a path to one. An agent that shows a query's results sends the rows once, in `updateDataModel`, and replaces them there. A list whose items hold a child or an action cannot be bound: the renderer resolves those where the component is written.
- **Rules.** What a component's `purpose` asks in a sentence, an entry may also say as a rule a program can hold a surface to: `once` (one Button with the `primary` variant a view), `count` (two to five options in a SegmentedControl), `slot` (a Menu's trigger without an action of its own). `view` marks the components that start a view of their own, a Dialog or a Drawer, and `shows` the values an agent may set to show a state without anyone changing them. The generator writes them to `a2ui/generated/v1/rules.json`, which `xds a2ui validate` reads.
- **What an agent cannot set.** The `target` of a Tour step names an element of the page by its id. The React renderer uses a component's id as a key and never writes it to the page, so an agent has no element it could name, and its tour shows the steps in the middle of the window. An item of a Menu has no `items` of its own there: the renderer finds an item's action by the schema of the list it is in, and one that names itself has no end to look through.
- **Layout and functions.** The catalog has no rows or columns and no functions of its own. A surface mixes catalogs: `Row`, `Column`, `List` and the functions come from the basic catalog, and the components from this one.
- **Client coverage.** The core catalog exposes the <!-- a2ui:core-count -->86<!-- /a2ui --> components every client has that an agent may draw, including `Rating`, `Carousel` and `ColorPicker`. The pointer catalog adds <!-- a2ui:pointer-names -->CommandPalette, Drawer, HoverCard, Kbd, ScrollArea, Toolbar, Tooltip and TreeView<!-- /a2ui -->. The touch catalog adds <!-- a2ui:touch-names -->BottomSheet<!-- /a2ui -->. <!-- a2ui:omitted-names -->AppShell, Breadcrumb, Fab, FileUpload, Menubar, NavigationRail, PullToRefresh, Sidebar, Skeleton, Splitter, SwipeableRow, TabBar, Toast, ToastQueue, TopBar and WheelPicker<!-- /a2ui --> carry an `a2ui.omit` entry: they are the app's own, as the host application owns pane layout and so `Splitter`. A platform-specific option such as DateRangePicker's `doneLabel` is documented on its catalog prop.
- **Versions.** The catalog's ID is a URI served by the documentation site, and its path carries the version, as A2UI's guide asks. Removing or renaming a component, an option or a value changes what an agent was prompted with, so it is breaking exactly as [the version policy](library.md#what-counts-as-breaking) says for the contract.
- **Project-defined visual variants.** The published built-in catalogs under `https://xds.studiocyf.app/a2ui/` are immutable and always describe only the shared built-in contract. An application that defines project visual variants (`Button`, `IconButton`, `Badge`, `Banner`, `Text`, `Card`, `Chip`, and pointer-only `Tooltip`) opts into an extended catalog under its own URI (`xds a2ui catalog --variants xds.variants.json --catalog-id https://shop.example.com/a2ui/v1/catalog.json --json`, `xds a2ui catalog pointer --variants xds.variants.json --catalog-id https://shop.example.com/a2ui/v1/pointer.json --json`, or `xds export-variants --format a2ui --catalog-id ...`), and registers those variants on the React renderer with `extendXdsCatalog(...)` and `extendXdsPointerCatalog(...)`. Attempts to reuse the `https://xds.studiocyf.app/a2ui/` namespace are rejected.
- **Sub-catalogs.** An agent prompt does not have to carry all <!-- a2ui:core-count -->86<!-- /a2ui --> core components. `xds a2ui catalog --only Card,Text,Button --json` (and `subsetCatalogDocument` / `subsetXdsCatalog` in `@xds/a2ui-react`) narrows a catalog document and its `## Accessibility` instructions to a selected subset of components, recording `x-xds-subset` metadata and optionally binding it to an application-owned `--catalog-id`.

## The implementations on React

The package is `@xds/a2ui-react`. In the template it is `packages/a2ui-react`, and it stays there: `xds create` copies neither it nor the generator, and a new project's contract leaves out the `a2ui` entries.

- For each component of the catalog, one `createComponentImplementation`: the schema comes from the generated catalog and is not written a second time, and the render passes the resolved props to the `@xds/react` component. A component's view is a file of its own, `src/views/<Name>.tsx`, as its specimen and its behavior test are, so two pull requests that each add a component do not meet in one file.
- A component's callback sends its action, after the value its event has is written to the path the agent bound (`report` in `src/views/helpers.tsx`). A field's value is bound both ways, as the renderer's own inputs are. A field an agent gives `clearable` writes what A2UI's `required` takes for nothing when it is cleared: an empty text, an empty list for `values`, and for a range no value at all, which removes the path. An empty text at the path is no choice in turn, unless an option stands for it (`choice`).
- The package exports the catalogs. The app gives them to its `MessageProcessor`, beside the basic catalog, and draws surfaces with the renderer's `A2uiSurface`. `xdsRendererCapabilities` is what the app tells its agent it can draw, with the catalogs of the installed package inline.
- `./mcp-app` is the same surfaces as an MCP App, and `mcp-app.html` that app as one page a server can serve.
- A stylesheet sets the renderer's `--a2ui-*` variables from xds's custom properties.

`@a2ui/react`, `@a2ui/web_core`, `zod` and `@xds/react` are platform peers: what the extension asks of the app is declared and short, as principle 5 says. The extension is `preview` while the renderer is 0.x, and its support window is the range of renderer versions its checks ran against.

## The basic catalog with xds components

An agent that knows only A2UI's basic catalog draws A2UI's own components, which the stylesheet puts in the app's theme. A0 showed that the renderer takes an app's implementations under the basic catalog's ID, so A4 drew them with xds's: `xdsBasicCatalog` is the basic catalog, with its ID, its document and its functions, and with the implementations of the components below replaced. An app registers it in place of `basicCatalog`. What the agent was prompted with and what its messages are checked against do not change. The views are typed by A2UI's own component APIs, so a change to the basic catalog that one does not follow does not compile.

| A2UI | xds | Not covered |
| --- | --- | --- |
| `Text` | Text: `body` as `body`, `caption` as `footnote` in the secondary tone. Inside a Button, bare text that takes the button's type | Markdown, unless the app gives the renderer's `MarkdownComponentContext` a component, as A2UI's own Text needs |
| `Button` | Button: `default` as `secondary`, `primary` as `primary`, `borderless` as `ghost`, with its child as the label. Disabled while a check fails | |
| `TextField` | TextField: `longText` as `multiline`, `number` and `obscured` as the native input's `number` and `password` types, which the React field takes beside the contract | |
| `CheckBox` | Checkbox, with the message of a failing check under it | |
| `ChoicePicker` | RadioGroup for one choice, a group of Checkbox for several, a ChipBar of Chip for `chips`; `filterable` puts a SearchField over the options | |
| `Slider` | Slider, with its value shown; `steps` divides the range | |
| `DateTimeInput` | DatePicker for a date. A time, or a date and a time, is the field's native input, as A2UI's own is, which takes any minute: TimePicker offers times a step apart, which the basic catalog does not say | |
| `Card`, `Divider`, `Tabs` | The component of the same name. A vertical Divider stands between the children of a row. Tabs shows the selected tab's child | |
| `Modal` | Dialog, opened by a press inside the trigger and titled by the agent's accessible name or, without one, by the trigger's label | |
| `Icon` | Icon, through a table from the catalog's 59 names to xds's icons. Twelve of those icons were added to `design/icons` for it, from Lucide like the others | `svgPath` |
| `Image` | Avatar for `avatar`, Thumbnail for the others: square for `icon` and `smallFeature`, 16:9 for the rest. The address passes A2UI's own check | `fit` |
| `Row`, `Column`, `List`, `Video`, `AudioPlayer` | None | They stay A2UI's, in the app's theme |

## Checks

- **The catalog.** The generated document passes the validation of `@a2ui/web_core`, the renderer's own core.
- **Cases.** A case is a recorded stream of messages, the user's steps, the actions expected back and the structure expected on screen (each node's role, name, value and state). It is data, a JSON file in `a2ui/cases` that names no framework, so the same streams are what another client's renderer would replay, what `xds a2ui examples` gives an agent, and what the validator must pass. The React library's browser tests replay the cases through the renderer with the xds catalog, as they run the behavior tests. They test xds's implementations, not the renderer. Two cases are streams of the basic catalog alone, replayed with `xdsBasicCatalog`, and between them they draw every basic component xds draws. A test holds the icon table to the basic catalog's names, and the components xds leaves to A2UI to the layouts and the players.
- **A consumer.** The package is installed in a new app outside the repository and drawn there, as every channel's packages are. Its MCP App page is run there in the host of the MCP Apps specification's own SDK, in a sandboxed frame.
- **The validator.** `xds a2ui validate` passes every recorded case with no finding, and a test in each language narrows one fixture catalog (`a2ui/fixtures/subset.json`) and compares the result, so the CLI and the React package cannot drift apart on what a sub-catalog is.
- **The documents.** The counts, the lists of names and the table of cases in this page and in [A2UI for React](a2ui-react.md) are written by `mise run tokens` between `<!-- a2ui:… -->` markers, and `check:generated` fails when they are stale.
- **A new specification.** A scheduled check fails when the specification names a version newer than the catalog's, which is how a new version becomes a task.

## Documentation

The extension has a page on the documentation site, [A2UI for React](a2ui-react.md), that replays the recorded streams through the React renderer. No server and no model stand behind it. The site also serves the catalogs at their IDs.

## Order of work

| Phase | Work | Done when | State |
| --- | --- | --- | --- |
| A0. Experiments | One xds component registered with `@a2ui/react` and drawn from a stream. Whether the basic catalog's ID takes an app's implementations. Which `--a2ui-*` variables exist. What the renderer adds to an app's bundle | Each has an answer | Done: [What A0 found](#what-a0-found) |
| A1. The catalog | The `a2ui` entries, the generator, the catalog documents, `xds a2ui catalog` and its MCP tool | The documents pass the core's validation and `check:generated` | Done |
| A2. React | `@xds/a2ui-react`, the stylesheet, the cases, the consumer check, the page on the site | The cases and the consumer check pass | Done |
| A3. First release | On the release train as `preview`. A row proposed for the ecosystem page's table of catalogs | The package is published | Published: the release job `a2ui-react` publishes the package after the web packages, first at 0.2.0 on 2026-12-02. [The listing](#the-listing) is yet to be proposed |
| A4. The basic catalog | Its components drawn with xds's, if A0 allows | The cases pass with the basic catalog | Done: [`xdsBasicCatalog`](#the-basic-catalog-with-xds-components) |

| A5. Documents that follow the contract | The counts, the names and the table of cases in the two pages written from the contract. The site's `llms.txt` pointed at the catalogs' real addresses | `check:generated` fails on a stale page | Done |
| A6. MCP Apps | The app's handshake, its messages and its actions as the specification of 2026-01-26 has them. The app as one page in the package, which `xds a2ui mcp-app` writes with the app's options | The package's tests pass against a host that holds the app to the specification, and the consumer check against the specification's own host | Done |
| A7. Validate and evaluate | `xds a2ui validate` and `xds a2ui examples`, with their MCP tools. The rules in the contract. An evaluation that asks a model for surfaces and scores them | Every case validates clean, and the evaluation's two baselines hold | Done: first model runs recorded in [the evaluation](#the-evaluation) |
| A8. Data | Lists and a Table's sort, selection and page bound to the data model. The capabilities an app sends its agent. Sub-catalogs that keep only the definitions they use | The `orders` case passes | Done |
| A9. A file each | The cases as data in `a2ui/cases`. The views in `src/views`. The variant extensions as a table | The same cases pass before and after | Done |

Another client is added when its condition in [Which clients](#which-clients) holds and someone asks for it.

## What A5 to A9 found

Measured on 2026-12-11 with `@a2ui/react` and `@a2ui/web_core` 0.17.0 and `@modelcontextprotocol/ext-apps` 2.0.4.

| Question | Answer |
| --- | --- |
| Does the renderer resolve a whole list from a path? | Yes. A prop whose schema is the list or a `DataBinding` resolves to the list at the path, and gets a setter that writes the list back. A setter on a literal does nothing, so a view may always call it |
| Can an app send its agent the catalogs it registered? | Not as the renderer writes them. `catalog.toJson()` of a catalog whose implementations were replaced, which is every xds catalog, leaves out each component's `description`, flattens `allOf` and writes the icon names inline: an agent prompted with it knows the props and not what a component is for. `xdsRendererCapabilities` puts the published documents in their place, and a test fails when the renderer starts keeping the descriptions, which is when the helper can go |
| What did a sub-catalog leave behind? | `$defs.anyComponent` still named every component of the full catalog, and the other definitions stayed whether a kept component used them or not. Both the CLI and the package now keep the definitions the kept components reach, and rebuild `anyComponent` |
| Did the MCP App keep to the MCP Apps specification? | No. It announced `ui/notifications/initialized` without the `ui/initialize` request the specification opens with, so it never had the host's capabilities or context; sent an action as `ui/message` with no ID and a parameter of its own, where the specification has a request with a `role` and `content`; did not read the `application/a2ui+json` resource that A2UI's guide carries messages in; told the host nothing of its size; and heard any window that posted to it |
| Can the specification's SDK be the bridge? | Not in the package: `@modelcontextprotocol/ext-apps` asks for zod 4 and the MCP SDK as peers, beside A2UI's renderer with zod 3. The bridge is a file with no dependency (`mcp-bridge.ts`), and the SDK's host, `AppBridge`, is what the consumer check runs the published page against |
| Can a host draw the page `xds a2ui mcp-app` wrote? | Not the one it wrote before: it imported `@xds/a2ui-react/mcp-app` by name, and a host draws an app in a sandbox that fetches nothing. The package now builds the app into one page with its script and stylesheets inside, 1.8 MB and 460 kB compressed, most of it A2UI's renderer with zod, the components, and their labels in every language |
| What did the validator get wrong on the recorded cases? | Three things, each a rule that was too simple. The basic catalog tells a date from a time by `format`, so formats are checked. A Table sorted by the agent has a literal `sort` nobody changes, which is right, so an entry says which values a component may only `shows`. And a prop the schema does not know made every branch of a component's `oneOf` fail, so one finding names the prop |

Left alone: A2UI's `getRendererCapabilities` keys its result `v1.0` where its own schema says `1.0`. That is the renderer's to settle, and the helper passes through what it gets.

## The evaluation

A catalog's descriptions and instructions are a prompt, and whether a change to them helps is a measurement, not an opinion. `a2ui/eval` asks a model for a surface for each of 24 tasks, with the catalogs in its prompt, and scores each answer four ways: `valid` (`xds a2ui validate` finds no error), `clean` (and no warning), `fits` (it draws the components the task needs, and a task that needs none of the heavier ones does not reach for them), and `pass`, all three. It reports each with a Wilson interval, the tokens the catalogs cost, and two runs side by side.

`mise run a2ui:eval` calls no model. It scores each task's recorded case in a model's place, which must all pass, and then an empty answer, which must never pass: 21 of 21 and 0 of 24 on 2026-12-11. Those two runs are what show the tasks and the check to be sound before an answer is paid for. A run that asks a model needs `--model` and the maintainer's own credentials (`--provider anthropic` with `ANTHROPIC_API_KEY`, or `--provider claude-cli` through a signed-in local `claude` CLI in `--safe-mode`), writes under `a2ui/eval/runs`, which is not committed, and is no part of any check. It asks for no fallback model: an answer another model wrote would be scored as this one's.

First runs against `claude-sonnet-5-5` (`--provider claude-cli --model sonnet --effort medium`, 1 rep per task, 0 rig errors, on 2026-12-18) measured the full core catalog (57 components) with 0 and 2 examples against a 24-component narrowed core catalog (`--only`) with 2 examples:

| Run | Tasks | Prompt tokens | Valid | Clean | Fits | Pass (95% CI) | Median latency |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `full-0ex` (57 core, 0 examples) | 24 | 45,177 | 100% (24/24) | 100% (24/24) | 100% (24/24) | 100% (24/24, 86–100%) | 7,296 ms |
| `full-2ex` (57 core, 2 examples) | 24 | 45,890 | 96% (23/24) | 96% (23/24) | 100% (24/24) | 96% (23/24, 80–99%) | 6,520 ms |
| `narrow-2ex` (24 core, 2 examples) | 16 | 30,589 | 88% (14/16) | 88% (14/16) | 88% (14/16) | 81% (13/16, 57–93%) | 5,233 ms |

On the 16 tasks shared with `narrow-2ex`, `full-0ex` passed 16/16 (100%, 81–100%) and `full-2ex` passed 15/16 (94%, 72–99%). Every pairwise difference lies within the overlapping 95% Wilson intervals at 1 rep, so these runs do not show a quality drop from narrowing; narrowing cut prompt tokens by 32% (−14,588 tokens/request) and median latency by 28%. Across all 64 answers, the only recurring schema mistake was placing a dynamic `{"@path": ...}` or `{"@call": ...}` inside `MediaCard.meta` (which takes a string array or a path to one, 2 failures in `library`), alongside one stray JSON brace in `orders-table` and one alternative component choice in `settings`.

## The listing

A2UI's ecosystem page lists catalogs in a table of its own, which takes a row by a pull request against `a2ui-project/a2ui` from someone who has signed Google's contributor agreement. The listing asks for a published package, the protocol versions it supports and a guide to install it, so the row is proposed once a release has published `@xds/a2ui-react`, by the maintainer, from their own account. This is the row, for the table under "Catalogs and component libraries" in `docs/site/src/content/docs/ecosystem/renderers.mdx`:

```md
| **[kjmin-dev/xds](https://github.com/kjmin-dev/xds)**<br />(`@xds/a2ui-react`) · [npm](https://www.npmjs.com/package/@xds/a2ui-react) · [Docs](https://xds.studiocyf.app/libraries/a2ui-react/) · [Catalog](https://xds.studiocyf.app/a2ui/v1/catalog.json) | Web (React) | `v1.0` | Experimental | Catalogs generated from the xds component contract cover shared controls, pointer interactions, and touch sheets. `@xds/a2ui-react` draws them, and the basic catalog's components, with the xds React components in the app's theme. |
```

And the pull request's description:

> Adds xds to "Catalogs and component libraries". xds is a design system whose component contract is generated into three A2UI v1.0 catalogs, served at their IDs under `https://xds.studiocyf.app/a2ui/v1/`. `@xds/a2ui-react` registers the xds React components under those catalogs' names with `@a2ui/react` 0.17.1 and `@a2ui/web_core` 0.18.0, and offers the basic catalog with its components drawn by xds under the basic catalog's ID. Its recorded streams are replayed in Google Chrome on every change, and drawn live without a model on [its page](https://xds.studiocyf.app/libraries/a2ui-react/). The catalogs pass `@a2ui/web_core`'s validation. xds is under the MIT license.

## When to stop

Three months after the release that first published the package, 0.2.0, that is by 2027-03-02, the extension either has a sign from outside (an issue or a pull request from someone else, the listing accepted, downloads rising) or it does not. Without one, no further client starts, and the work left is keeping the catalogs and the basic catalog's views at the current specification. A4 did not wait for that sign: it was built with A3, on 2026-12-02, at the maintainer's request.

## Risks

- **The renderer changes.** It is 0.x. The support window and the cases bound the cost, and the catalog document, which is the larger part, does not depend on the renderer.
- **The basic catalog changes.** Its views are typed by A2UI's component APIs, and the tests hold the icon table and the components xds draws to the basic catalog, so a renderer release that changes either fails the checks before it is taken.
- **Peers.** The app adds the renderer and `zod`. They are declared, and nothing else is asked.
- **A2UI may theme design systems itself.** Its roadmap plans declarative primitives styled to the design system. If that arrives, the stylesheet of this extension becomes smaller, which is the direction it should go.
- **A large catalog.** The shared components and their instructions may be more than a prompt should carry. See the open questions.
- **The MCP Apps specification changes.** The bridge is written from the specification of 2026-01-26, not built on its SDK. The consumer check runs the page in the SDK's host at a pinned version, so a new version of the specification is taken by raising the pin and seeing what fails.
- **The page is large.** A host reads `mcp-app.html` whole each time it shows the app. `--only` narrows what the app registers, not what the page holds: a smaller page is one an app bundles itself, from `--template`. Splitting it into chunks was considered for #197 and does not help: a host draws the page in a sandbox that fetches nothing the server has not listed, so every chunk would have to be written into the same page, and the host reads that whole. What the page does save is in what it leaves out: the prose of the schemas, and the components of the basic catalog that xds draws itself.
- **Rules that are wrong.** A rule turns a sentence of guidance into a finding. Each one is a warning, not an error, and the recorded cases must pass them all, which is where a rule that is too strict shows first.

## Open questions

1. Whether `@a2ui/react` accepts an app's implementation of a basic component. Answered by A0: it does.
2. Which contract components stay out of the catalog. Each excluded component records its reason in `a2ui.omit` in `design/components.json`.
3. How much of the catalog an agent needs in its prompt. Addressed by sub-catalog filtering (`xds a2ui catalog --only ...` and `subsetXdsCatalog` in `@xds/a2ui-react`).
4. How the scaffold offers an extension: a target of its own in `template.json`, or a unit that a client's target may include. Until it is answered, the extension stays in the template, and a project has none of it.
5. The contribution rules of the A2UI repository for work written with coding agents. Checked on 2026-12-18 (`CONTRIBUTING.md` and `pr_lint.yml`): requires Google's CLA, a conventional PR title (`<= 120` chars), Prettier formatting, and no `CHANGELOG.md` edits; no restriction on coding agents.
6. Whether the app in an MCP host should leave the pointer catalog out where the host says the device has no hover (`deviceCapabilities.hover`). It does not: the agent chose its catalog before the app was drawn, and a surface that names a catalog the app dropped is refused whole.
7. What a model does with the catalogs. Answered by the first `claude-sonnet-5-5` runs in [the evaluation](#the-evaluation): 24/24 valid and fitting with the full catalog at 0 examples, and 32% fewer prompt tokens with a 24-component narrowed catalog within overlapping 95% confidence intervals.

## Not in this design

- **A renderer, for any client.** Solid, Vue, Svelte, React Native and GPUI wait for one. If people who use xds there ask and none appears, an engine on `@a2ui/web_core` for the web libraries is the first thing to reconsider.
- **A chat kit over AG-UI.** AG-UI carries A2UI surfaces between an agent and an app, and CopilotKit draws conversations for React, Angular, Vue and React Native. The app's transport and its conversation are its own.
- **A conformance suite for renderers**, or any proposal to A2UI beyond the row in its table of catalogs.
- **An agent, a server, or a hosted demo that calls a model.** `@xds/a2ui-react/mcp-app` and `xds a2ui mcp-app` are the app a host draws; the MCP server, its tools and the model remain the application's own. The evaluation calls a model only when a maintainer runs it with one named: it is not published, and no check runs it.

## Sources

- A2UI: [specification v1.0](https://a2ui.org/specification/v1.0-a2ui/) and its [evolution guide](https://a2ui.org/specification/v1.0-evolution-guide/), [basic catalog](https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json) and its [implementation guide](https://a2ui.org/specification/v1.0-basic-catalog-implementation-guide/), [catalogs](https://a2ui.org/concepts/catalogs/), [defining a catalog](https://a2ui.org/guides/defining-a-catalog/), [SDKs and renderers](https://a2ui.org/concepts/sdks/), [A2UI in MCP Apps](https://a2ui.org/guides/a2ui-in-mcp-apps/), [ecosystem](https://a2ui.org/ecosystem/renderers/), [roadmap](https://a2ui.org/roadmap/)
- Renderers: [`@a2ui/react`](https://github.com/a2ui-project/a2ui/tree/main/typescript/renderers/react), [`@a2ui/web_core`](https://github.com/a2ui-project/a2ui/tree/main/typescript/core/web_core), [`a2ui_flutter`](https://github.com/a2ui-project/a2ui/tree/main/dart/a2ui_flutter), [material3-expressive-a2ui](https://github.com/Language-Lit/material3-expressive-a2ui)
- MCP Apps: [`@modelcontextprotocol/ext-apps`](https://github.com/modelcontextprotocol/ext-apps), whose specification of 2026-01-26 and whose types (`spec.types.ts`) the bridge is written from
- AG-UI: [introduction](https://docs.ag-ui.com/introduction), [generative UI specifications](https://docs.ag-ui.com/concepts/generative-ui-specs)
