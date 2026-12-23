---
paths:
  - "a2ui/**"
  - "packages/a2ui-react/**"
---

# A2UI extension

- The A2UI catalogs are generated from the `a2ui` entry of each component in `design/components.json` by `mise run tokens`: never edit `a2ui/generated` or `packages/a2ui-react/src/generated`.
- A component added to the contract gets an `a2ui` entry, its props or the reason it stays out (`omit`), and a prop keeps the contract's name.
- A web component in a catalog gets its view in `packages/a2ui-react/src/views/<Name>.tsx` (`export const view: View<"Name">`) and its line in `src/views/index.ts`, which fails to typecheck until it is there, and a case that draws it, which the package's tests ask for.
- A case is data: `a2ui/cases/<name>.json` (the messages, the steps, and the actions, values and structure expected), which names no framework. `mise run tokens` writes the cases into `src/generated/cases.ts`, into `a2ui/generated/v1/examples.json` (what `xds a2ui examples` prints) and into the table of `docs/a2ui-react.md`. Every case must pass `xds a2ui validate` with no finding: a case that is right and still gets one means the rule is too simple, not that the case changes.
- In an `a2ui` entry, `bind` on a list or an object of plain values lets an agent give a path to it; `rules` (`once`, `count`, `slot`…`without`) say what the component's `purpose` asks in a form `xds a2ui validate` holds a surface to; `view: true` marks a component that starts a view of its own; `shows` names the values an agent may set as literals to show a state; `carries` on an action names the prop its event's value is written to before it is sent, which the generator asks for where the contract's event has a value. A rule's message says what to write instead.
- The counts, lists of names and the table of cases in `docs/a2ui.md` and `docs/a2ui-react.md` are written between `<!-- a2ui:KEY -->` markers by `mise run tokens` (`a2ui/docs.ts`): never type one.
- `cli/src/a2ui.rs` and `packages/a2ui-react/src/index.ts` each narrow a catalog (`--only`, `subsetCatalogDocument`); both run `a2ui/fixtures/subset.json`, so change them together.
- `a2ui/vendor/a2ui` holds A2UI's own schemas (the basic catalog and the common types), copied from `@a2ui/web_core` for the CLI's validator: update them with the renderer, never by hand.
- `packages/a2ui-react/src/mcp-bridge.ts` is the MCP Apps protocol, written from the specification with no dependency; `test/mcp-app.test.tsx` holds the app to it with a host that records every violation, and `npm/web/a2ui-mcp-host.ts` runs the published `mcp-app.html` in the host of `@modelcontextprotocol/ext-apps`. The package cannot depend on that SDK (it asks for zod 4).
- `a2ui/eval` measures a catalog with a model. `mise run a2ui:eval` calls none (it scores the recorded cases and an empty answer); a run with `--model` spends the maintainer's money, so never start one unasked, and no check may run one.
- The views that draw A2UI's basic catalog with xds (`xdsBasicCatalog`) are in `src/basic.tsx`, typed by A2UI's own component APIs, and a case with `xdsBasic: true` draws them; the tests ask that those cases draw every one, and that every icon name of the basic catalog has an xds icon.
