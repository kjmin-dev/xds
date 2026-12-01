# xds for agent-drawn interfaces

This is a design, and nothing in it is built. It describes the first [extension](library.md#extensions) of the library: renderers that draw what an agent sends as [A2UI](https://a2ui.org/) with xds components, and after them a chat kit over [AG-UI](https://docs.ag-ui.com/introduction).

An agent that answers with a form instead of a paragraph sends the app a description of the form, and the app draws it with its own components. A2UI is the format of that description: a flat list of components by name, a data model they bind to, and the actions that go back to the agent. What the agent may name is a catalog, the list of components an app can draw. xds already has one: [the contract](../design/components.json) gives 41 components the same names and options on every client. AG-UI is another layer, the stream of events between an agent and an app (text, tool calls, state, requests for approval), and it carries A2UI surfaces inside it. The A2UI specification calls AG-UI its standard transport binding.

## What exists

Checked on 2026-12-01 against the pages under [Sources](#sources).

| Subject | State |
| --- | --- |
| A2UI specification | v1.0 is current, and its page was last updated on 2026-06-08. v0.9.1 and v0.9 are previous, v0.8 is deprecated |
| What v1.0 means for a design system | The `theme` property is gone, so color, type and spacing are the host's. An agent chooses among semantic values, such as a button's `variant` |
| Official renderers | React, Lit and Angular (v0.8, v0.9.1, v1.0), Flutter and SwiftUI (v0.9.1, v1.0), Jetpack Compose (v0.9.1) |
| Community renderers at v1.0 | Svelte 5, Compose Multiplatform, React with Material 3 Expressive, WeChat Mini Program |
| Community renderers below v1.0 | Vue (v0.9.x), React Native (v0.8), a second Compose Multiplatform (v0.9.x), Lynx, three for terminals |
| Not on the ecosystem page | A SolidJS renderer, and a renderer in Rust. json-render has Solid among its targets and an A2UI adapter, and the page lists it as a related project, not as a renderer |
| The A2UI roadmap | No further official frameworks ("Community Projects cover more frameworks and platforms") and no conformance suite for renderers. The repository has `conformance/core` and `conformance/agent` |
| The shared web core | `@a2ui/web_core` 0.16.1: message processing, surface and data models on `@preact/signals-core`, catalogs and their validation. Its `package.json` also depends on `lit`, `@lit/context`, `zod`, `zod-to-json-schema` and `validate-color` |
| The basic catalog | 18 components and 14 functions. `Text` has two variants, `caption` and `body`, and "should be rendered using a Markdown parser when possible", with the raw text as the fallback |
| AG-UI | 1.0, which its documentation calls stable and frozen: 31 event types in eight families, an HTTP POST in and server-sent events out |
| A2UI inside AG-UI | Activity events (`ACTIVITY_SNAPSHOT`, `ACTIVITY_DELTA`) through `@ag-ui/a2ui-middleware`, whose default is A2UI v0.9 |
| AG-UI in an app | First-party client SDKs for TypeScript, Python and .NET, and community ones for Kotlin, Go, Dart, Java, Rust and others. The components that draw a conversation come from CopilotKit, for React, Angular, Vue and React Native |

## Decisions

| Question | Decision | Reason |
| --- | --- | --- |
| A2UI or AG-UI | Both, in that order. The renderer depends on no transport, and AG-UI is one adapter of it. The chat kit comes after the renderers | They are different layers, and the renderer is the smaller one |
| Where it lives | In this repository, under `@xds` and the crates' `xds-` prefix, on the release train | One set of checks and one version. The cost is that the renderer reads as a part of xds; an engine that imports no xds component (below) is meant to offset it |
| Parity | An [extension](library.md#extensions), outside the component contract | Principle 2 would otherwise hold the first release until five channels have it |
| First clients | Solid and GPUI, listed together | Neither has a renderer on the ecosystem page |
| Catalogs | The basic catalog first, then a catalog generated from the contract | The ecosystem page asks a renderer for the core layout, text, input and action components. The xds catalog is what no other renderer has |
| Core | `@a2ui/web_core` on the web, and a new crate in Rust | Following the specification costs less on the official core, and Rust has none |
| Conformance | Fixtures that both renderers pass, in this repository first, and proposed upstream afterwards as an issue | A proposal that is declined still leaves the regression tests |
| Chat kit | Every AG-UI event family, and CommonMark with tables. It starts once the renderers are listed | It is the largest part, and the part [the stop rule](#when-to-stop) can still cut |
| Demo | Recorded streams replayed on the documentation site, and a reference server that runs with the reader's own model key | No running cost, and the same output every time |

## Packages

The names are proposals.

| Package | Channel | Contents |
| --- | --- | --- |
| `@xds/a2ui-solid` | npm, web | The engine on `@a2ui/web_core`, the basic catalog drawn with `@xds/solid`, and the transports |
| `xds-a2ui` | crates.io | The core in Rust: messages, surfaces, the data model, bindings, functions and checks. It names no GPUI type |
| `xds-a2ui-gpui` | crates.io | The GPUI renderer, and the basic catalog drawn with `xds-ui` |
| `@xds/agent-solid`, `xds-agent`, `xds-agent-gpui` | Later | The chat kit |

In the template they are `packages/a2ui-solid`, `crates/acme-a2ui` and `crates/acme-a2ui-gpui`, renamed by the release build as the components are. How the scaffold offers an extension is an [open question](#open-questions).

## The renderer

### Engine and catalog

A renderer has two halves. The engine applies the agent's messages, holds the surfaces and their data model, resolves bindings, runs functions and validation checks, and sends actions back. A catalog maps a component name to something that draws it from its resolved props and its children.

The engine imports no xds component. The basic catalog and the xds catalog are the two maps that ship, and an app may pass a map of its own, so a Solid or GPUI app that does not use xds can still use the engine.

### On the web: Solid

`packages/ui-solid/src/preview.tsx` already draws a screen written as data: each state slot is a signal, and a prop that follows the state is a getter. The A2UI renderer keeps that shape and replaces "a function of the state" with "a binding to a path of the data model". `@a2ui/web_core` holds its models in Preact signals, and the renderer reads them into Solid's, so that a write to one path updates only the props bound to it.

Whether that bridge keeps updates so narrow, and what the core's dependencies add to an app's bundle, are the first things to measure. If either fails, the decision to use the official core on the web is taken again.

What does not depend on the framework, the table from the basic catalog's props to xds's and the table of icon names, is kept apart, as `packages/ui-core` keeps what the preview renderers share. A renderer for another web framework would then add only its drawing. None is planned: React has the official renderer, and Svelte has a community one at v1.0.

### In Rust: the core and GPUI

`xds-a2ui` takes a message and returns the IDs of the components whose resolved props changed. The toolkit decides what to draw again, so the crate serves any Rust interface and not only GPUI.

- The data model is a JSON value written by JSON Pointer, and each binding records the paths it reads.
- It resolves literals, `@path` bindings and `@call` functions, and templates with their relative paths and `@index`.
- It enforces a function's `allowedCallers` and the user-activation rule, and evaluates `@checks`.
- Messages for the agent (`action`, function calls and responses, `error`) collect in a queue the host sends. The crate has no transport and no async runtime.
- v1.0 first. Reading v0.9.1 by normalizing it to v1.0 is needed before the chat kit, because the AG-UI middleware sends v0.9 by default.
- `formatNumber`, `formatCurrency`, `formatDate` and `pluralize` need locale data. Which crate provides it is open.

`xds-a2ui-gpui` is a view that holds the core and notifies GPUI of the changed components. Its catalog maps names to `xds-ui`'s components, inputs write to the local data model, and actions leave through a channel the app gives it.

### The basic catalog on xds components

| A2UI | xds | Not covered |
| --- | --- | --- |
| `Text` | Text: `body` as `body`, `caption` as `footnote` | Markdown, until the chat kit's renderer exists. The raw text is shown, which the catalog's guide allows |
| `Button` | Button: `default` as `secondary`, `primary` as `primary`, `borderless` as `ghost` | A child other than one `Text`: xds's Button takes a label, not a node |
| `TextField` | TextField: `longText` as `multiline` | `number` and `obscured`, which the contract has no option for |
| `CheckBox`, `Slider`, `Divider`, `Card`, `Tabs` | The component of the same name | |
| `Modal` | Dialog | |
| `ChoicePicker` | RadioGroup, a group of Checkbox, ChipBar or Select, chosen by `variant`, `displayStyle` and `filterable` | Filtering inside a Select |
| `DateTimeInput` | DatePicker | A time: the contract has no time input |
| `Icon` | Icon | A table from the catalog's 59 names to xds's icons, and `svgPath` |
| `Image` | Avatar for the `avatar` variant, otherwise an image element of the extension | Thumbnail's fixed ratios do not express `fit` |
| `Row`, `Column`, `List` | Layout elements of the extension, spaced by the theme's tokens | They are not components of the contract |
| `Video`, `AudioPlayer` | The browser's elements on the web | `xds-ui` has no media component: GPUI shows the description and opens the URL |

What a client cannot draw is recorded per client, as the contract's `differences` are. Each row's last column is either closed before the first release or stated in the renderer's documentation.

### The xds catalog

The second catalog is generated from `design/components.json`. A component's `purpose` and `accessibility` become its description and the catalog's `instructions`, so the rule that `primary` is used once per view reaches the agent as it reaches a person. Variants, sizes and tones become enumerations, and flags become booleans.

The contract does not say what type a field has, which props take a child, or which callback is an action. So each component in the contract gains an `a2ui` entry naming its bindable props, its child slots and its actions, written once and checked against the libraries' types.

The catalog's ID is a URI that carries the release train's version, served by the documentation site. Removing or renaming a component, an option or a value changes what an agent was prompted with, so it is breaking exactly as [the version policy](library.md#what-counts-as-breaking) says for the contract. A renderer advertises the touch-only and pointer-only components only on the clients that have them.

### Transports

The first release reads a JSONL stream and server-sent events. The AG-UI adapter, which takes the `a2ui-surface` activities of a run and returns actions, arrives with the chat kit.

## Conformance fixtures

A case is four files:

| File | Contents |
| --- | --- |
| `stream.jsonl` | The agent's messages, in order, with step marks |
| `script.json` | What the user does at each step: press a component, type into one, choose an option |
| `expect.jsonl` | The messages the renderer must send after each step: actions with their resolved context, function responses, errors |
| `tree.json` | The structure the screen must have after each step: each node's role, name, value and state, in order |

The cases cover the life of a surface, components that arrive before the ones they reference, absolute and relative bindings, templates, inputs that stay local until an action, local and agent-side functions in both directions, the 14 basic functions, validation checks, a missing catalog ID, caller and user-activation rules, the URL rules of the basic catalog's guide, and the accessibility attributes.

The Solid renderer runs them in the browser, as the behavior tests run. The GPUI renderer runs them in GPUI's test context; how its structure is read there is open. The Rust core must also pass the upstream `conformance/core` suite. The recorded streams of the demo are cases, so the demo cannot drift from what is tested.

Cases sit in a folder per specification version. A scheduled check fails when the upstream `specification/versions.json` names a version that has no folder, which is how a new version of the specification becomes a task.

Once both renderers pass, the format is proposed to the A2UI repository as an issue, before any pull request.

## The chat kit

It starts once the renderers are listed.

- **Store.** A store without a framework turns AG-UI events into a conversation: messages, reasoning, tool calls with their streamed arguments and results, activities, subagent runs, shared state patched by JSON Patch, and interrupts that wait for an answer. On the web it stands on `@ag-ui/client`. The Rust client is open: a community crate exists and has not been evaluated. Both stores are held to the same recorded event traces, each with the conversation expected after every event, and every one of the 31 event types is in at least one trace.
- **Components.** A conversation list, a message, markdown text, a reasoning block, a tool call card, an activity host (an A2UI surface, or an activity type the app registers), a subagent trace, an interrupt prompt (a confirmation, or a form built from the interrupt's response schema) and a composer. An app registers its frontend tools, and the kit runs them and returns their results in the next run.
- **Tokens.** The components are built from tokens the theme contract already has, so a custom theme stays valid.
- **Markdown.** CommonMark, and tables, which are a GitHub extension and not CommonMark. Raw HTML is shown as text and never interpreted. A library parses in each language, and xds draws. Both renderers must build the same tree of blocks and inlines for the examples of the CommonMark specification, which is the parity check. While a message streams, closed blocks are kept and only the last block is parsed again. The basic catalog's `Text` then uses the same renderer, limited to what the catalog allows (no HTML, images or links).

Selecting and copying text across blocks, and tables, are the open parts in GPUI.

## Demo and reference server

The documentation site replays recorded streams through the Solid renderer, with no server behind it. The repository holds a reference server for Cloudflare Workers: an AG-UI endpoint that builds its prompt from the catalog, streams surfaces, keeps each thread in a Durable Object and shows one interrupt. It runs with the reader's own model key and is not hosted.

## CLI and MCP

`xds a2ui catalog` prints a catalog, and `xds a2ui validate <file>` checks a recorded stream against one. Both are also MCP tools, so a coding agent that writes an A2UI agent reads the catalog the way it reads tokens today.

## Order of work

| Phase | Work | Done when |
| --- | --- | --- |
| X0. Experiments | The bridge from `@a2ui/web_core` to Solid and the bundle it costs. The upstream `conformance/core` suite run from Rust. Reading a screen's structure in GPUI's tests | Each has an answer, or the decision it rests on is taken again |
| X1. Shared data | The extension in `docs/library.md` and its checks. The table from the basic catalog to xds, and the icon names. The fixture format and the first cases | Two renderers can be written against one set of cases |
| X2. Solid | The engine and the basic catalog | The cases pass, and the documentation site replays them |
| X3. Rust and GPUI | `xds-a2ui` and `xds-a2ui-gpui`, alongside X2 | The same cases and `conformance/core` pass |
| X4. First release | Both on the release train as `preview`. Two rows proposed to the A2UI ecosystem page, and the conformance format proposed as an issue | The packages are published, and the pull request is open |
| X5. The xds catalog | The generator, `xds a2ui` and its MCP tools, the reference server | The catalog is generated from the contract, and the server draws it |
| X6. Chat kit | v0.9.1 in the Rust core, the stores and their traces, the Solid components, markdown, the GPUI components | Decided at [the stop rule](#when-to-stop) |

At most three lines of work are reviewed at once: Solid, Rust with GPUI, and whatever is not this design.

## When to stop

Three months after X4, the extension either has a sign from outside (an issue or a pull request from someone else, the listing accepted, downloads rising) or it does not. Without one, X6 does not start, and the work left is following the specification, which is kept up for at least six months from X4.

## Risks

- **Read as xds-only.** A Solid developer may pass over a package under `@xds`. The engine that imports no component is the answer, and the documentation shows it with other components.
- **Listing waits for Rust.** Releasing both renderers together holds the Solid one until the Rust core is done, and another Solid renderer may be listed first. X2 and X3 run side by side, and the Rust core's first scope is v1.0 and the basic catalog only.
- **The official core's dependencies.** `lit` and `zod` are dependencies of `@a2ui/web_core`. An app does not choose them, and principle 5 keeps what a library brings short.
- **Upstream may add renderers or decline the proposal.** The roadmap names no further frameworks today, and it can change.
- **The specification moves.** v0.8, v0.9 and v1.0 each renamed messages or keys. The fixtures per version and the scheduled check bound the cost.
- **The chat kit is large.** Every event family and all of CommonMark, in two toolkits. It is last so that it can be cut.

## Open questions

1. How the scaffold offers an extension: a target of its own in `template.json`, or a unit that the Solid and GPUI targets may include.
2. Whether a `Button` with a child other than one `Text` is drawn as a pressable region of the extension, or refused.
3. A time input, and `number` and `obscured` fields: added to the contract on every client, or drawn by the extension alone.
4. Which crate gives the Rust core its number, currency, date and plural rules.
5. The basic catalog's `Checkable` type, which six components inherit and which was not read.
6. The contribution rules of the A2UI repository for work written with coding agents. Listing needs Google's contributor agreement.

## Not in this design

- Renderers for React, Svelte, Flutter and Compose, which exist at v1.0, and for the other clients until someone asks.
- An agent framework. The reference server shows one way to send surfaces, and an app keeps its own.
- MCP Apps, which carry HTML in a sandboxed frame and need no renderer.
- A hosted demo that calls a model.

## Sources

- A2UI: [specification v1.0](https://a2ui.org/specification/v1.0-a2ui/), [basic catalog](https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json) and its [implementation guide](https://a2ui.org/specification/v1.0-basic-catalog-implementation-guide/), [catalogs](https://a2ui.org/concepts/catalogs/), [SDKs and renderers](https://a2ui.org/concepts/sdks/), [ecosystem renderers](https://a2ui.org/ecosystem/renderers/), [roadmap](https://a2ui.org/roadmap/), [`@a2ui/web_core`](https://github.com/a2ui-project/a2ui/tree/main/typescript/core/web_core)
- AG-UI: [introduction](https://docs.ag-ui.com/introduction), [specification 1.0](https://docs.ag-ui.com/spec/1.0), [generative UI specifications](https://docs.ag-ui.com/concepts/generative-ui-specs), [interrupts](https://docs.ag-ui.com/concepts/interrupts), [repository](https://github.com/ag-ui-protocol/ag-ui) with [the A2UI middleware](https://github.com/ag-ui-protocol/ag-ui/tree/main/middlewares/a2ui-middleware)
