# The web library

The xds components for React, Solid, Vue and Svelte are published on npm. These are the same components, stylesheet and tokens that `xds create` copies into a project, built and renamed for apps that do not use the scaffold. The design behind them is in [xds as a library](library.md).

| Package | Contents |
| --- | --- |
| `@xds/react`, `@xds/solid`, `@xds/vue`, `@xds/svelte` | The components, their design preview at `./preview`, and the stylesheets |
| `@xds/core` | Code shared by the four frameworks. Each framework package depends on it |
| `@xds/tokens` | The tokens as CSS custom properties and TypeScript constants, and the preset themes |

The web channel has `preview` stability while its behavior library, Zag.js 2, is in prerelease: a minor release may move to a newer Zag.js ([Stability levels](library.md#stability-levels)). Its packages are published under `latest`, as every release is:

```sh
npm install @xds/react
```

The framework is a peer dependency: React `^19.2.0` (tested on 19.3.0), SolidJS `^2.0.0` (`solid-js` and `@solidjs/web`, tested on 2.0.4), Vue `^3.5.0` (tested on 3.5.47), or Svelte `^5.57.0` (tested on 5.60.0). Nothing else from xds is required: no token build, no CLI and no Tailwind CSS.

## Use the components

Import the stylesheet once, then the components:

```tsx
import "@xds/react/styles.css";
import { Button, Dialog } from "@xds/react";
```

The Solid package's `solid` export condition provides components with uncompiled JSX, which Solid's Vite plugin compiles for the DOM or the server. Other tools use the DOM build. The Svelte package contains Svelte components that the app's own compiler compiles.

`@xds/<framework>/page.css` gives the page the background, text color, font and type size of a scaffolded app. Without it, the page keeps its own styles, and each component uses the library font and colors.

## Styles stay out of the app's way

- Every rule in `styles.css` is in the `xds` cascade layer or a layer inside it. Styles outside a layer always win over it. Layers declared after `xds` also win. To keep the `xds` layer first, import `styles.css` before the app's own CSS or declare `@layer xds;` first.
- The stylesheet styles only the library's own elements: those with a class starting with `xds-` and their contents. Tailwind's reset (preflight) and the library font apply only there. Content passed to a component is reset like the component's own elements.
- Utilities use fixed values and the library tokens (`--xds-*`). They use no global Tailwind variables such as `--spacing` that the app could redefine. Animation keyframes use the `xds-` prefix.
- Part classes use the `xds-` prefix (`xds-button`, `xds-dialog__title`), so a generic class such as `.button` or `.card` in the app is never styled by the library.

### With Tailwind CSS in the app

An app with Tailwind CSS 4.1 or later can share Tailwind utilities with the library instead of loading them twice. To do this, import `tailwind.css` before Tailwind:

```css
@import "@xds/react/tailwind.css";
@import "tailwindcss";
```

This file orders the layers as `theme, base, xds, components, utilities`. It provides the tokens as Tailwind theme values (`bg-xds-accent-default`, `rounded-xds-lg`) and names every utility the library uses, so the app's Tailwind generates them. The app's own Tailwind theme then applies to those utilities.

## Customization

The layers below follow [Customization](library.md#customization). Each one applies to the whole page or to a single element and its contents, and can change while the app is running.

| Layer | On the web |
| --- | --- |
| 0. Mode | Light and dark follow the system setting. Set `data-theme="light"` or `data-theme="dark"` on `<html>` to fix the mode for the page, or on any element to fix it inside that element |
| 1. Preset | Install `@xds/tokens`, import `@xds/tokens/themes/<name>.css` and set `data-xds-theme="<name>"`. Presets: forest, indigo (the default), ocean, plum, sunset |
| 2 to 5. Theme file | Write a [theme file](cli.md#xds-check-theme-file), then run `xds export-theme brand.json -o brand.css`. It checks the file like `xds check-theme` and writes a stylesheet for `data-xds-theme="brand"` |
| 5b. Visual variants | Write a [variant manifest](cli.md#xds-check-variants-file), export typed `CustomButtonVariant` objects with `xds export-variants xds.variants.json --format web --library react -o src/variants.ts` (and `--format css -o src/variants.css` if custom color tokens are declared), and pass them to `Button`, `IconButton`, or `Defaults` |
| 6. Component defaults | `<Defaults value={{ Button: { variant: "primary" } }}>` gives the components inside it a variant (built-in or `CustomButtonVariant`), size, tone, shape, ratio or layout when the app passes none |
| 7. Instance | Every component puts the app's `className` (`class` outside React), `style`, `id` and `data-*` attributes on its root element, beside its root part class |

```html
<html data-theme="dark" data-xds-theme="ocean">
  <!-- … -->
  <aside data-theme="light" data-xds-theme="brand">…</aside>
</html>
```

A theme stylesheet sets every token, not just the ones that differ, so a theme inside another theme inherits nothing from it. A token set by hand, such as `:root { --xds-radius-md: 4px }`, changes only that custom property. Component tokens that refer to it keep their resolved values, and the contrast checks no longer cover the result. To change a role everywhere it is used, use a theme file.

### Visual variants

Custom button variants work across React, Solid, Vue, and Svelte with both `styles.css` and `tailwind.css` — and keep working after `xds eject Button` because they rely only on two-layer CSS custom properties (`--button-rest-*` / `--button-bg`) and optional `--xds-ext-color-*` token variables in `@layer xds.variants`, never on `.xds-button` selectors:

```tsx
import "@xds/react/styles.css";
import "./variants.css"; // generated by `xds export-variants --format css` (only when custom tokens are declared)
import { Button, Defaults, IconButton } from "@xds/react";
import { ghostDangerButton, promotionButton } from "./variants";

<Defaults value={{ Button: { variant: promotionButton } }}>
  <Button>Upgrade</Button>
  <IconButton icon="trash" label="Delete" variant={ghostDangerButton} />
</Defaults>;
```

Pass `extraButtonVariants: buttonVariants` to `designPreview({ extraButtonVariants })` to inspect custom variants inside the design preview in light, dark, and more-contrast modes.

### Defaults

```tsx
<Defaults value={{ Button: { size: "lg" }, Badge: { tone: "accent" } }}>
  <Toolbar />
</Defaults>
```

An option passed to the component wins over the closest `Defaults`. A `Defaults` inside another replaces only the options it names. The defaults apply to the app's own components. The parts a component draws itself, such as a Banner's action button, keep their look.

| Component | Options |
| --- | --- |
| Button, IconButton | `variant`, `size` |
| Text | `variant`, `tone` |
| Badge, Banner | `tone` |
| Avatar, AvatarStack, Icon, ProgressRing, Spinner, ToggleGroup | `size` |
| Skeleton | `shape` |
| Thumbnail | `ratio` |
| MediaCard, Steps | `layout` |

### Labels

```tsx
<Labels locale="ko" value={{ dismiss: "숨기기" }}>
  <App />
</Labels>
```

Built-in presets are included for `ar` (`rtl`), `de`, `en`, `es`, `fr`, `ja`, `ko`, and `zh-Hans` (generated from `design/locales.json`), along with `resolveLabelLocale()`, `labelsForLocale()`, `directionForLocale()`, `LABEL_LOCALES`, `LABELS_BY_LOCALE`, and `LOCALE_DIRECTION`. Passing `locale` applies the resolved BCP-47 preset (e.g. `"ko-KR"`, `"zh-CN"`, `"ar-SA"`), `applyDirection` opts into setting `dir="ltr" | "rtl"` on the subtree, and `value` overrides individual keys on top of it. Project-defined visual variants exported by `xds export-variants --format web` also cover `CustomTextVariant`, `CustomCardVariant`, `CustomChipVariant`, and `CustomTooltipVariant` alongside `CustomButtonVariant`, `CustomBadgeTone`, and `CustomBannerTone`.

`Labels` gives the components inside it the names of their own parts in the app's language, such as a Banner's dismiss button or a Tour's Next. `labels` in `design/components.json` lists every key with its English default and the components that use it, the same on every client. A label passed to a component wins over the closest `Labels`, and a `Labels` inside another replaces only the labels it names. Each library has it under the same name (`<Labels :value>` in Vue).

### Overlay container

Menus, dialogs, tooltips and the lists of fields are drawn at the end of the page's body, above everything else. The browser hides the body behind an element in fullscreen and behind a native dialog opened with `showModal()`, and the overlays with it. There, `OverlayContainer` has the components inside it draw their overlays in an element of the app's instead:

```tsx
const [stage, setStage] = useState<HTMLElement | null>(null);

<div ref={setStage}>
  <OverlayContainer container={stage}>
    <Editor />
  </OverlayContainer>
</div>;
```

`container` is an element, or a function that gives one as an overlay opens. While there is none the overlays go to the closest `OverlayContainer` outside it, and otherwise to the body. The element has to be in the page's own tree: the overlays do not work inside a shadow root. Each library has it under the same name (`<OverlayContainer :container>` in Vue).

### Parts

Each component's root element has the class `xds-` followed by the component name in kebab case: `xds-button`, `xds-icon-button`, `xds-date-range-picker`. For an overlay, the root element is its surface: the dialog panel, the menu, the tooltip, or the toast. Components with their own stylesheet also have documented inner parts, which follow the BEM naming pattern (`xds-dialog__title`, `xds-select__trigger`). States are visible through the native pseudo-classes, the `aria-*` attributes and Zag.js's `data-state`. Anything else, including the Tailwind utilities on an element, is internal and can change in any release.

```css
.checkout .xds-button--primary {
  border-radius: 0;
}
```

## Root attributes, focus and uncontrolled controls

Every component puts the `id` and the `data-*` attributes the app gives it, such as a test's `data-testid`, on its root element, the element with its root part class. For an overlay that is its surface.

```tsx
<Banner id="saved" data-testid="saved-banner">Saved</Banner>
```

The controls an app focuses or measures hand it their native element, and report when it takes and loses the focus with `onFocus` and `onBlur`: Button and IconButton (the button), TextField (the input or the text area), SearchField, Checkbox and Switch (the input).

| Library | The native element |
| --- | --- |
| React | The `ref` prop: `<TextField ref={inputRef} … />` |
| Solid | The `ref` prop, a variable or a function |
| Vue | The component's exposed `focus()`, `blur()` and `element()`, through a template ref |
| Svelte | The component's `focus()`, `blur()` and `element()`, through `bind:this` |

TextField and SearchField take `readOnly`: the native `readonly` attribute, so the text can be selected and copied but not changed, and a read-only field still takes the focus and is submitted with its form. A read-only SearchField shows no clear control.

TextField, SearchField, Checkbox, Switch, RadioGroup, SegmentedControl, Tabs, Select and Slider are controlled while the app gives their `value` (`checked` for Checkbox and Switch), even as `undefined`. Without it, a control keeps its own, from `defaultValue` (`defaultChecked`), and still reports each change to `onChange`; a form's reset puts it back to its default, short of SegmentedControl and Tabs, which choose a view and stay on it.

Every control that holds a value takes a `name` and is submitted with its form under it: a DateTimePicker as `YYYY-MM-DDTHH:mm`, a Switch as `on` while it is on, and a control of several values, such as a TagInput, once for each. A form submits nothing for one that is `disabled`.

```tsx
<TextField label="Title" defaultValue="Weekly report" name="title" />
<Checkbox label="Subscribe" defaultChecked name="subscribe" />
<Select label="Plan" options={plans} defaultValue="team" onChange={track} />
```

A RadioGroup or Select given `value={undefined}` is controlled and shows nothing chosen; leaving `value` out is what makes it keep its own choice.

A Select, a Combobox, a TimePicker, a TreeView, a CommandPalette or a Sidebar with 500 rows or more (and a Table with 200 rows or more) draws only the rows in view and keeps the room of the others, so a list of ten thousand opens and moves its highlight about as fast as a list of a hundred. Nothing sets this: the arrow keys, Home and End, the page keys and a search by typing work on the options, not on the rows drawn, and each row tells assistive technology where it is among them all (`aria-posinset`/`aria-setsize` or `aria-rowindex`/`aria-rowcount`). A Select still gives its form a native `<select>` with every option, submitted and reset as any other; for a list this long it is taken out of the page's layout, so the browser's autofill does not fill it.

A Conversation with `count` and `renderItem` draws only the messages near the ones in view. Their heights are measured as they are drawn, so a message may be as tall as it needs and may grow. Give it `itemKey` too: earlier messages then load above the one being read without moving it. A feed that takes its messages as children draws them all. Either way the feed scrolls in the height the app gives it.

## Eject a component

When an app needs what the layers above do not offer, such as another variant or a different structure, `xds eject` copies a component's sources into the app. The app then owns that component. The other components stay in the library and keep receiving fixes when the app upgrades it. Ejecting is available for `@xds/react`, `@xds/solid`, `@xds/vue` and `@xds/svelte`, with `preview` stability, and copies from the one the app depends on (`--library react`, `solid`, `vue` or `svelte` chooses when it has more than one). The other channels are listed in [Eject](library.md#eject).

```sh
xds eject Dialog          # one or more components, by name: Dialog, date-picker
xds eject --dry-run Menu  # what would be written, and nothing more
xds eject --list          # what was ejected, and which copies the app has changed
```

The copies come from the `@xds/react` the app has installed, at that version, so the CLI does not have to match the library's version. They are written to `src/components/xds` (or the directory given with `--dir`):

| File | Contents |
| --- | --- |
| `Dialog.tsx`, `dialog.ts`, `dialog.css` | The component, its classes and its stylesheet. A file starts with a comment naming the version it was copied from. In Solid the component is `Dialog.tsx` too; in Vue and Svelte it is `Dialog.vue` or `Dialog.svelte`, with the components that draw only its parts beside it (`AccordionPanel.vue`) |
| `parts.ts`, `base.css`, `overlay.css` | What the copies share: the function that names their parts, the reset and font that the library applies to its own elements, and the level the overlays are drawn on and how they leave. Each eject writes them again from the installed version, unless the app has changed them |
| `styles.css` | Imports the copies' stylesheets in the order of the library's stylesheet. `xds eject` writes it again when it adds a component, and writes `styles.css.xds-new` beside it if the app has changed it |
| `xds-eject.json` | At the root of the app: the components, the version each came from, and a hash of each file as copied |

A copy is compiled by the app's own Tailwind CSS 4.1 or later. Import the library's `tailwind.css` before Tailwind and the copies' stylesheet after it:

```css
@import "@xds/react/tailwind.css";
@import "tailwindcss";
@import "./components/xds/styles.css";
```

Then import the component from its copy instead of from the library:

```tsx
import { Dialog } from "./components/xds/Dialog.tsx"; // React and Solid
import Dialog from "./components/xds/Dialog.vue"; // Vue; Dialog.svelte in Svelte
```

- **Class names.** A copy's part classes and keyframes start with the app's prefix instead of `xds`: `shop-dialog__title` in the copy of an app named `shop`, `xds-dialog__title` in the library. The rules for one never match the other, so the app can use both. The prefix is the app's package name without its scope, in lowercase letters and digits, or the value of `--prefix`; `xds-eject.json` keeps it for the next components. Choose one that the app's own classes do not start with: `base.css` resets the elements whose class starts with the prefix, as the library's stylesheet does for `xds-`. The copies keep reading the library's tokens (`--xds-*`), so a theme reaches them as it reaches the library.
- **What a copy still imports.** Components that a copy draws, such as the Button in a Banner, come from the library, or from their copies when they have been ejected too. Hooks, types and helpers that components share come from the library's base: `@xds/react/base`, `@xds/solid/base`, `@xds/vue/base` or `@xds/svelte/base`. Both are public: a release that changes a name in a base is breaking.
- **Components that share a source** are ejected together: Button and IconButton; TextField and SearchField; Select, DatePicker and DateRangePicker.
- **Packages.** Copies of components built on Zag.js import its packages directly. `xds eject` prints the install command for any the app lacks, at the versions the library uses.
- **Compiling the copies.** A copy is the library's source, so the app's own tools compile it: Vite with the framework's plugin, which a Vite app of that framework has. The copies type-check with the library's own settings: React's JSX transform, Solid's JSX with `jsxImportSource: "@solidjs/web"`, `vue-tsc` with `strictTemplates`, and `svelte-check`. A Vue copy's props are a type from another module, which Vite's compiler of `.vue` files resolves with TypeScript's JavaScript API: TypeScript 7 has none, so `xds eject` lists `typescript@^6.0.3` among the packages to install when the app has no `typescript` of its own.
- **React Compiler.** `@xds/react`'s components are published compiled by React Compiler. A copy is source: it is compiled when the app runs the compiler itself, and is drawn again in full on every render when it does not. Every copy keeps to the compiler's rules, so the app can turn it on for them.
- **Files already present.** Nothing in the app is replaced without `--force`. A copy written before another component was ejected keeps importing that component from `@xds/react`, and `xds eject` names those files so their imports can be changed by hand.
- **A newer library.** A copy does not change when `@xds/react` is upgraded, though the next eject brings `parts.ts` and `base.css` up to the installed version if the app has not changed them. `xds eject --list` shows the version each component came from and which files no longer match their copies. To take a newer version, commit the copies, run `xds eject <component> --force`, and review the difference.

The MCP server offers the same as the `eject` tool (a dry run unless `write` is true) and the `ejected` tool.

## How the packages are built and checked

`node npm/web/build.ts` builds the six packages into `npm/dist/web`. It:

- compiles the TypeScript with tsrs, Vue with Vite and vue-tsc, and Svelte with svelte-package;
- compiles the React components with [React Compiler](https://react.dev/learn/react-compiler), as the scaffolded app's Vite plugin does, and fails if the compiler leaves a component or a hook out. A component drawn again with the props it had reuses what it drew, whether or not the app runs the compiler too; the compiled components import `react/compiler-runtime`, which is part of React 19;
- builds the Solid package twice: once as JSX source and once compiled for the DOM;
- compiles `styles.css` with Tailwind into the `xds` layer, and writes `tailwind.css` for Tailwind apps;
- writes the sources `xds eject` copies into `@xds/react`'s `eject` directory, with a manifest that says which files each component needs, and formats them with oxfmt;
- renames `acme` to `xds` the way `xds create` renames a project, and fails if `acme` is left anywhere.

`node npm/web/consumer.ts` is the external consumer check for this channel. For each framework, it:

- packs the packages and installs them with npm in a new app outside the repository, which has only Vite and the framework's Vite plugin;
- draws the design preview from `./preview` in that app, once with `styles.css` and once in an app with its own Tailwind CSS that imports `tailwind.css`;
- compares every section and every open overlay, pixel by pixel, with the same app in a project that `xds create` makes from this repository under the name `xds`, at 1280 and 390 pixels wide, in both modes. A capture that differs is taken again, twice at most, before it counts. Up to 16 pixels may differ by at most 8 levels in a channel: Chrome sometimes draws the anti-aliased corner of a native button differently while the computed styles match;
- repeats the comparison with a custom theme ([`npm/web/consumer/brand.json`](../npm/web/consumer/brand.json)). The app built from the packages applies it with the stylesheet `xds export-theme` writes. The scaffolded app applies it with its token build.
- ejects every component with `xds eject --all` into another app with Tailwind CSS, type-checks the copies with the framework's checker, draws the preview with them in place of the library's components (`Preview`'s `components`), and compares it in the same way, with the default theme and the custom one.

CI runs this check for every change that can reach a web library, for the frameworks it touches, and on a pull request with `--quick`: the custom theme is compared with the finished stylesheet at both widths, with Tailwind CSS at 1280 pixels only, and not with the ejected copies, which read its colors from the same variables as the package does ([how CI chooses](library.md#order-of-work)). The release workflow runs it whole and publishes the web packages only after it passes.
