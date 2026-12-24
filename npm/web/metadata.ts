// Discovery metadata and generated READMEs for the web npm packages (`@xds/tokens`, `@xds/core`,
// `@xds/react`, `@xds/solid`, `@xds/vue`, `@xds/svelte`, and `@xds/a2ui-react`).

import { componentCount } from "../component-count.ts";
import { DOCS_SITE, PREVIEW_SITE, REPOSITORY_URL, SOCIAL_IMAGE } from "../package-metadata.ts";

export type Framework = "react" | "solid" | "vue" | "svelte";

/** Each package: where its sources are, the name it has in the template and when published. */
export const PACKAGES = {
  tokens: { dir: "packages/tokens", from: "@acme/tokens", name: "@xds/tokens" },
  core: { dir: "packages/ui-core", from: "@acme/ui-core", name: "@xds/core" },
  react: { dir: "packages/ui", from: "@acme/ui", name: "@xds/react" },
  solid: { dir: "packages/ui-solid", from: "@acme/ui-solid", name: "@xds/solid" },
  vue: { dir: "packages/ui-vue", from: "@acme/ui-vue", name: "@xds/vue" },
  svelte: { dir: "packages/ui-svelte", from: "@acme/ui-svelte", name: "@xds/svelte" },
  a2ui: { dir: "packages/a2ui-react", from: "@acme/a2ui-react", name: "@xds/a2ui-react" },
} as const;

export type PackageKey = keyof typeof PACKAGES;

export const DESCRIPTIONS: Record<PackageKey, string> = {
  tokens:
    "DTCG design tokens, WCAG contrast-checked themes, CSS custom properties, and TypeScript constants for the xds cross-platform design system.",
  core: "Shared core for xds web UI libraries (@xds/react, @xds/solid, @xds/vue, @xds/svelte): prop contracts, class recipes, Zag.js helpers, and styles.",
  react: `Accessible React 19 UI components for the xds cross-platform design system: ${componentCount("web-react")} WCAG contrast-checked components with Tailwind CSS v4, Zag.js, and xds eject.`,
  solid: `Accessible SolidJS 2 UI components for the xds cross-platform design system: ${componentCount("web-solid")} WCAG contrast-checked components with Tailwind CSS v4, Zag.js, and xds eject.`,
  vue: `Accessible Vue 3 UI components for the xds cross-platform design system: ${componentCount("web-vue")} WCAG contrast-checked components with Tailwind CSS v4, Zag.js, and xds eject.`,
  svelte: `Accessible Svelte 5 UI components for the xds cross-platform design system: ${componentCount("web-svelte")} WCAG contrast-checked components with Tailwind CSS v4, Zag.js, and xds eject.`,
  a2ui: "A2UI v1 React renderer and catalog for the xds design system: render AI agent A2UI surfaces with the accessible components and themes of @xds/react.",
};

export const KEYWORDS: Record<PackageKey, string[]> = {
  tokens: [
    "design-system",
    "design-tokens",
    "dtcg",
    "css-variables",
    "tokens",
    "theme",
    "theming",
    "wcag",
    "accessibility",
    "tailwindcss",
    "cross-platform",
    "xds",
  ],
  core: [
    "design-system",
    "design-tokens",
    "components",
    "ui",
    "ui-core",
    "zag-js",
    "cross-platform",
    "xds",
  ],
  react: [
    "design-system",
    "design-tokens",
    "components",
    "ui",
    "ui-library",
    "component-library",
    "react",
    "react-19",
    "tailwindcss",
    "tailwind",
    "zag-js",
    "accessible",
    "wcag",
    "dtcg",
    "cross-platform",
    "eject",
    "xds",
  ],
  solid: [
    "design-system",
    "design-tokens",
    "components",
    "ui",
    "ui-library",
    "component-library",
    "solid",
    "solidjs",
    "tailwindcss",
    "tailwind",
    "zag-js",
    "accessible",
    "wcag",
    "dtcg",
    "cross-platform",
    "eject",
    "xds",
  ],
  vue: [
    "design-system",
    "design-tokens",
    "components",
    "ui",
    "ui-library",
    "component-library",
    "vue",
    "vue3",
    "tailwindcss",
    "tailwind",
    "zag-js",
    "accessible",
    "wcag",
    "dtcg",
    "cross-platform",
    "eject",
    "xds",
  ],
  svelte: [
    "design-system",
    "design-tokens",
    "components",
    "ui",
    "ui-library",
    "component-library",
    "svelte",
    "svelte5",
    "tailwindcss",
    "tailwind",
    "zag-js",
    "accessible",
    "wcag",
    "dtcg",
    "cross-platform",
    "eject",
    "xds",
  ],
  a2ui: [
    "a2ui",
    "a2ui-react",
    "a2ui-catalog",
    "agent-ui",
    "generative-ui",
    "ai-agents",
    "react",
    "design-system",
    "components",
    "ui",
    "xds",
  ],
};

export function homepageOf(key: PackageKey): string {
  switch (key) {
    case "a2ui":
      return `${DOCS_SITE}/libraries/a2ui-react/`;
    case "tokens":
      return `${DOCS_SITE}/tokens/colors/`;
    default:
      return `${DOCS_SITE}/libraries/web/`;
  }
}

const FRAMEWORK_LABEL: Record<Framework, string> = {
  react: "React 19",
  solid: "SolidJS 2",
  vue: "Vue 3",
  svelte: "Svelte 5",
};

function frameworkExample(framework: Framework): string[] {
  const name = PACKAGES[framework].name;
  switch (framework) {
    case "react":
    case "solid":
      return [
        "```tsx",
        `import "${name}/styles.css";`,
        `import { Button } from "${name}";`,
        "",
        "export function App() {",
        '  return <Button variant="primary">Save</Button>;',
        "}",
        "```",
      ];
    case "vue":
      return [
        "```vue",
        '<script setup lang="ts">',
        `import "${name}/styles.css";`,
        `import { Button } from "${name}";`,
        "</script>",
        "",
        "<template>",
        '  <Button variant="primary">Save</Button>',
        "</template>",
        "```",
      ];
    case "svelte":
      return [
        "```svelte",
        '<script lang="ts">',
        `  import "${name}/styles.css";`,
        `  import { Button } from "${name}";`,
        "</script>",
        "",
        '<Button variant="primary">Save</Button>',
        "```",
      ];
  }
}

const BANNER = `![xds — One design system across different stacks](${SOCIAL_IMAGE})`;

export function webPackageReadme(key: PackageKey): string {
  const name = PACKAGES[key].name;
  const webDocs = `${DOCS_SITE}/libraries/web/`;
  const overviewDocs = `${DOCS_SITE}/libraries/overview/`;
  const componentsDocs = `${DOCS_SITE}/components/`;

  if (key === "core") {
    return [
      `# ${name}`,
      "",
      `Shared core for the [xds](${DOCS_SITE}) web component libraries: prop types, class recipes, stylesheet primitives, and Zag.js helpers.`,
      "",
      "Install the package for your framework instead: [`@xds/react`](https://www.npmjs.com/package/@xds/react), [`@xds/solid`](https://www.npmjs.com/package/@xds/solid), [`@xds/vue`](https://www.npmjs.com/package/@xds/vue), or [`@xds/svelte`](https://www.npmjs.com/package/@xds/svelte).",
      "",
      `[Documentation](${webDocs}) · [Components](${componentsDocs}) · [GitHub](${REPOSITORY_URL})`,
      "",
    ].join("\n");
  }

  if (key === "a2ui") {
    const a2uiDocs = `${DOCS_SITE}/libraries/a2ui-react/`;
    return [
      `# ${name}`,
      "",
      BANNER,
      "",
      `[Documentation](${a2uiDocs}) · [A2UI v1 catalog](${DOCS_SITE}/a2ui/v1/xds.json) · [Components](${componentsDocs}) · [GitHub](${REPOSITORY_URL})`,
      "",
      `The [xds](${DOCS_SITE}) design system as an [A2UI](https://a2ui.org) v1 catalog: render AI agent surfaces with the accessible components of \`@xds/react\`, using your app's light/dark mode and contrast-checked theme.`,
      "",
      "## Install",
      "",
      "```sh",
      `npm install ${name} @xds/react @a2ui/react @a2ui/web_core zod`,
      "```",
      "",
      "## Quick start",
      "",
      "```tsx",
      'import "@xds/react/styles.css";',
      `import "${name}/styles.css";`,
      `import { xdsBasicCatalog, xdsCatalog, xdsPointerCatalog } from "${name}";`,
      "```",
      "",
      "Register the catalogs with A2UI's `MessageProcessor` alongside its basic catalog and render each surface with `A2uiSurface`. Use `xdsBasicCatalog` in place of `basicCatalog` when an agent speaks only the A2UI basic catalog so every surface inherits xds styling.",
      "",
      "## Why @xds/a2ui-react",
      "",
      "- **Published A2UI v1 JSON catalogs** served at canonical URLs (`xds.json`, `xds-basic.json`, `xds-pointer.json`).",
      "- **Shared design tokens and themes** — agent surfaces match your React app's colors, typography, spacing, and dark/more-contrast modes automatically.",
      "- **Recorded stream test cases** (`@xds/a2ui-react/preview`) verified pixel by pixel in headless Chrome.",
      "",
      `This package is a preview, matching A2UI's renderers. See [A2UI for React](${a2uiDocs}) for setup, catalog IDs, and theme customization.`,
      "",
    ].join("\n");
  }

  if (key === "tokens") {
    const tokensDocs = `${DOCS_SITE}/tokens/colors/`;
    const themesDocs = `${DOCS_SITE}/tokens/themes/`;
    return [
      `# ${name}`,
      "",
      BANNER,
      "",
      `[Tokens reference](${tokensDocs}) · [Themes](${themesDocs}) · [Web library](${webDocs}) · [GitHub](${REPOSITORY_URL})`,
      "",
      `The DTCG design tokens of [xds](${DOCS_SITE}): CSS custom properties, typed TypeScript constants, and five WCAG contrast-checked preset themes (\`indigo\`, \`ocean\`, \`forest\`, \`plum\`, and \`sunset\`).`,
      "",
      "## Install",
      "",
      "```sh",
      `npm install ${name}`,
      "```",
      "",
      "## Apply a preset theme",
      "",
      "The framework packages (`@xds/react`, `@xds/solid`, `@xds/vue`, `@xds/svelte`) already bundle the default `indigo` theme. Install `@xds/tokens` to switch presets or scope a theme to a subtree:",
      "",
      "```css",
      '@import "@xds/tokens/themes/ocean.css";',
      "```",
      "",
      "```html",
      '<html data-xds-theme="ocean">',
      "```",
      "",
      `Every preset passes the WCAG contrast check of each foreground and background pair across light, dark, and more-contrast modes. Generate custom brand themes with \`npx @xds/cli check-theme\` and \`npx @xds/cli export-theme\`. See [Tokens](${tokensDocs}) and [xds as a library](${overviewDocs}).`,
      "",
    ].join("\n");
  }

  const label = FRAMEWORK_LABEL[key];
  return [
    `# ${name}`,
    "",
    BANNER,
    "",
    `[Documentation](${webDocs}) · [Live preview](${PREVIEW_SITE}) · [Components](${componentsDocs}) · [GitHub](${REPOSITORY_URL})`,
    "",
    `${componentCount(`web-${key}`)} accessible ${label} components for the [xds](${DOCS_SITE}) cross-platform design system — sharing DTCG design tokens, WCAG contrast checks, and one component contract across React, Solid, Vue, Svelte, React Native, Compose Multiplatform, Flutter, SwiftUI, and GPUI.`,
    "",
    "## Highlights",
    "",
    "- **Zero-config CSS or Tailwind CSS v4** — import `styles.css` directly (scoped to `@layer xds`), or import `tailwind.css` into your own Tailwind CSS 4.1+ build.",
    "- **WCAG contrast-verified themes** — 5 built-in themes (`indigo`, `ocean`, `forest`, `plum`, `sunset`) and custom brand themes checked across light, dark, and more-contrast modes.",
    "- **Verified keyboard & ARIA behavior** — powered by Zag.js and tested across all four web frameworks in headless Chrome.",
    "- **Own any component with `xds eject`** — copy individual component sources into your app (`npx @xds/cli eject Button`) while keeping the rest on the package.",
    "- **Coding-agent ready** — inspect tokens, options, and contrast checks via `npx -y @xds/cli@latest mcp`.",
    "",
    "## Install",
    "",
    "```sh",
    `npm install ${name}`,
    "```",
    "",
    "## Quick start",
    "",
    ...frameworkExample(key),
    "",
    `Every component forwards \`class\`/\`style\` onto a stable root class (such as \`xds-button\`). Wrap a subtree in \`Defaults\` or \`Labels\` to customize default options and localized strings, import \`${name}/page.css\` for page background and typography, or switch to \`${name}/tailwind.css\` in Tailwind CSS 4.1+ apps.`,
    "",
    `This channel is a preview while Zag.js 2 is a prerelease. See [Web (npm)](${webDocs}) and [xds as a library](${overviewDocs}) for dark mode, custom themes, and \`xds eject\`.`,
    "",
  ].join("\n");
}
