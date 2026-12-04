---
paths:
  - "a2ui/**"
  - "packages/a2ui-react/**"
---

# A2UI extension

- The A2UI catalogs are generated from the `a2ui` entry of each component in `design/components.json` by `mise run tokens`: never edit `a2ui/generated` or `packages/a2ui-react/src/generated`.
- A component added to the contract gets an `a2ui` entry, its props or the reason it stays out (`omit`), and a prop keeps the contract's name.
- A web component in a catalog gets its view in `packages/a2ui-react/src/implementations.tsx`, which fails to typecheck until it is there, and a case in `src/cases.ts` that draws it, which the package's tests ask for.
- The views that draw A2UI's basic catalog with xds (`xdsBasicCatalog`) are in `src/basic.tsx`, typed by A2UI's own component APIs, and a case with `xdsBasic: true` draws them; the tests ask that those cases draw every one, and that every icon name of the basic catalog has an xds icon.
