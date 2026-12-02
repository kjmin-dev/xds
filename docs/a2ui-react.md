# A2UI for React

An agent that answers with a form instead of a paragraph can send the app an [A2UI](https://a2ui.org/) surface: a description of the form, which the app draws with its own components. `@xds/a2ui-react` lets a React app draw those surfaces with the xds components, in its own theme. The design behind it is in [the A2UI extension](a2ui.md).

The package is a preview, as A2UI's renderer is, and it is not published yet: it joins the release train in phase A3 of the design. Until then it is built and checked on every change, and this page describes it as it will be published.

| Part | Contents |
| --- | --- |
| The catalogs | Three JSON documents an agent writes its messages from, one per set of clients, generated from the component contract |
| `@xds/a2ui-react` | The xds components of `@xds/react` registered under the catalogs' names, the stylesheet that puts A2UI's own components in the app's theme, and the recorded cases at `./preview` |
| `xds a2ui catalog` | The catalogs on the command line, and as the `a2ui_catalog` tool of `xds mcp` |

## The catalogs

A catalog lists the components an app can draw, with their options. Each one's ID is the address it is served at:

| Catalog | ID | Components |
| --- | --- | --- |
| xds | `https://xds.studiocyf.app/a2ui/v1/catalog.json` | The 34 components every client has |
| xds for pointers | `https://xds.studiocyf.app/a2ui/v1/pointer.json` | Tooltip |
| xds for touch | `https://xds.studiocyf.app/a2ui/v1/touch.json` | BottomSheet |

A component's props are its names in the contract: its variants, sizes and tones as enumerations, its flags as booleans, and its fields, with a few props the contract leaves to each client's code, such as a Button's `label` and `onPress`. Each component's description is its purpose, and the catalog's instructions tell the agent how to lay the components out and what each one's accessibility asks of it. Toast and Skeleton are the app's to show, and Sidebar, TopBar and TabBar are the app's own navigation, so they are not in any catalog.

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

`@xds/react`, `@a2ui/react`, `@a2ui/web_core`, `zod` and React are peers: the app has its own, and the package asks for no other. It was checked with `@a2ui/react` and `@a2ui/web_core` 0.17, which draw A2UI 1.0.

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
- **Actions.** A Button's `onPress`, a Menu item's `onSelect` and every other action send an event to the agent with the context it names. A Menu's trigger opens the menu, so the agent gives it no action of its own.
- **Checks.** A field shows the message of a failing check as its error, and a Button with checks is disabled while one fails, as A2UI's own Button is.
- **Theme.** The components take the app's theme, its mode and its `Defaults`, as everywhere else: an agent chooses a variant, never a color.

## A2UI's components in the app's theme

An agent may also draw A2UI's basic components, and a surface always has its rows and columns. Those are A2UI's own, styled by `--a2ui-*` custom properties. `@xds/a2ui-react/styles.css` sets them from the xds tokens, so they take the app's colors, type, spacing and radii in both modes, and under a theme applied to part of the page.

The stylesheet does two more things, both because A2UI's own defaults are not in a cascade layer while the xds stylesheet is:

- It sets the page's `color-scheme` again from `data-theme`, which A2UI's defaults would otherwise hold to the system's mode.
- It gives the basic components' buttons and fields the page's font, which the xds stylesheet gives only to its own elements.

Import it after `@xds/react/styles.css`. An app that sets one of the `--a2ui-*` properties itself does it after this stylesheet.

## The recorded cases

`@xds/a2ui-react/preview` holds eight recorded cases: a form with checks, a status with actions, choices bound to the data model, a menu and a tooltip, a dialog, a list drawn from the data model, dates and a select, and A2UI's basic components in the theme. Each one is the messages an agent sends, what a person does, and what should follow: the actions the agent gets back, the values the data model holds, and what is on screen. Between them they draw every component of the web catalogs.

<!-- demo: a2ui -->

`<Preview name="booking" onAction={...} />` replays one case, or all of them without a name. No agent and no model stand behind them.

## How it is checked

- **The catalogs.** `mise run check:generated` fails when a document is older than the contract. A test validates each document against A2UI's own definition of a catalog, loads it into the renderer's core and checks that the core writes it back unchanged.
- **The cases.** The package's browser tests replay every case through the renderer, in Google Chrome, and check what is on screen, the actions sent and the data model.
- **A consumer.** `mise run check:a2ui-react` packs the package with `@xds/react`, installs them with npm in a new React app outside the repository, and compares every case there, pixel by pixel, with the same case drawn from the sources, at a desktop and a phone width in both color modes. CI runs it for every change that can reach it.
