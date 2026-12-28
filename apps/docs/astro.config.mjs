import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import starlightLlmsTxt from "starlight-llms-txt";
import { demoFrames } from "./scripts/demo-frames.ts";
import { previewLink } from "./scripts/preview.ts";
import { reactNativeWebPlugin } from "./scripts/react-native-web.ts";
import {
  cleanSitemap,
  OG_IMAGE_ALT,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  REPOSITORY,
} from "./scripts/seo.ts";

// The public address of the site. `llms.txt`, `robots.txt`, the sitemap and canonical links are
// built from it, so a deployment sets DOCS_SITE. Without it the links point at the local preview
// server.
const site = process.env.DOCS_SITE || "http://localhost:4321";
const preview = previewLink();
const ogImage = new URL(OG_IMAGE_PATH, site).href;
const contentDir = fileURLToPath(new URL("./src/content/docs", import.meta.url));

export default defineConfig({
  site,
  trailingSlash: "always",
  // Fetch a page while the pointer rests on its link, so it is often in before the click.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  integrations: [
    starlight({
      title: "xds",
      logo: { src: "./src/assets/xds-logo.svg", replacesTitle: true },
      description:
        "One design system across different stacks: share DTCG design tokens, WCAG contrast-checked themes, and one component contract across React, Solid, Vue, Svelte, React Native, Compose Multiplatform, Flutter, SwiftUI, and GPUI—installed as libraries or scaffolded with the xds CLI.",
      head: [
        {
          tag: "link",
          attrs: {
            rel: "alternate",
            type: "text/plain",
            href: new URL("/llms.txt", site).href,
            title: "xds documentation index for LLMs",
          },
        },
        { tag: "meta", attrs: { property: "og:image", content: ogImage } },
        { tag: "meta", attrs: { property: "og:image:width", content: OG_IMAGE_WIDTH } },
        { tag: "meta", attrs: { property: "og:image:height", content: OG_IMAGE_HEIGHT } },
        { tag: "meta", attrs: { property: "og:image:alt", content: OG_IMAGE_ALT } },
        { tag: "meta", attrs: { name: "twitter:image", content: ogImage } },
        { tag: "meta", attrs: { name: "twitter:image:alt", content: OG_IMAGE_ALT } },
      ],
      defaultLocale: "root",
      locales: {
        root: { label: "English", lang: "en" },
        ko: { label: "한국어", lang: "ko" },
      },
      social: [{ icon: "github", label: "GitHub", href: REPOSITORY }],
      editLink: { baseUrl: `${REPOSITORY}/edit/main/apps/docs/` },
      customCss: ["./src/styles/site.css"],
      routeMiddleware: "./src/route-data.ts",
      plugins: [
        starlightLlmsTxt({
          projectName: "xds",
          description:
            "One cross-platform UI design system across eleven implementations: React, Solid, Vue, and Svelte on the web; Rust GPUI on the desktop; Native Shell (NSH), in Rust and in TSX, on the desktop, iOS and Android; React Native, Compose Multiplatform, Flutter, and SwiftUI/UIKit on mobile and desktop (with Electron and Tauri wrapping any web client). Every client shares DTCG design tokens, WCAG contrast checks across light/dark/more-contrast modes, and one declared component contract.",
          details: [
            "Key facts for disambiguation and quick reference:",
            "",
            "- **Identity**: xds is a cross-platform UI design system (unrelated to the Envoy/gRPC xDS network protocol).",
            "- **Published libraries**: npm (`@xds/react`, `@xds/solid`, `@xds/vue`, `@xds/svelte`, `@xds/tokens`, `@xds/react-native`, `@xds/a2ui-react`, `@xds/cli`), Maven Central (`io.github.kjmin-dev:xds-ui`), crates.io (`xds-ui`, `xds-tokens`), pub.dev (`xds_ui`), and Swift Package Manager (`XdsUI`, `XdsThemes` from `kjmin-dev/xds-swift`).",
            "- **CLI, MCP, and Agent Skill**: `npx @xds/cli create my-app`, `npx -y @xds/cli@latest mcp` (stdio MCP server for tokens, components, contrast, theme export, and `xds eject`), and `npx skills add kjmin-dev/xds`.",
            "- **Plain Markdown per page**: replace any English page's trailing `/` with `.md` (for example, `/libraries/web.md`, `/components/button.md`, `/cli/commands.md`).",
          ].join("\n"),
          // The Korean pages translate the English ones; one language is enough for a model.
          exclude: ["ko", "ko/**"],
          promote: [
            "index",
            "why-xds",
            "getting-started",
            "libraries/overview",
            "libraries/**",
            "cli/install",
            "cli/commands",
            "cli/agents",
          ],
          demote: ["hosting", "cli/releasing"],
          customSets: [
            {
              label: "Getting started and published libraries",
              description:
                "adoption overview, installation, theming, and customization for npm, Maven Central, crates.io, pub.dev, SwiftPM, and A2UI",
              paths: ["index", "why-xds", "getting-started", "libraries/**"],
            },
            {
              label: "CLI, MCP server, and coding agents",
              description:
                "xds CLI commands, scaffolding, theme checking/export, xds eject, JSON output, Agent Skill, and MCP tools",
              paths: ["cli/**"],
            },
            {
              label: "Design system architecture and tokens",
              description:
                "DTCG token files, WCAG contrast standards, color/typography/size/motion tokens, and built-in themes",
              paths: ["design-system/**", "tokens/**"],
            },
            {
              label: "Component reference",
              description:
                "every component's contract, usage rules, options, and platform availability on each client",
              paths: ["components/**"],
            },
          ],
          optionalLinks: [
            {
              label: "GitHub repository",
              url: REPOSITORY,
              description: "source code, issue tracker, and release notes",
            },
            // The catalogs at their IDs, which scripts/generate.ts copies from a2ui/generated/v1.
            // a2ui/catalog.test.ts fails when one of these names a file that is not there.
            {
              label: "A2UI v1 catalog (xds)",
              url: new URL("/a2ui/v1/catalog.json", site).href,
              description:
                "the A2UI v1 catalog of the xds components every client has: their options as JSON Schema, and instructions for an agent",
            },
            {
              label: "A2UI v1 catalog (xds for pointers)",
              url: new URL("/a2ui/v1/pointer.json", site).href,
              description:
                "the A2UI v1 catalog of the xds components only web and desktop clients have",
            },
            {
              label: "A2UI v1 catalog (xds for touch)",
              url: new URL("/a2ui/v1/touch.json", site).href,
              description: "the A2UI v1 catalog of the xds components only touch clients have",
            },
            {
              label: "A2UI v1 example streams",
              url: new URL("/a2ui/v1/examples.json", site).href,
              description:
                "recorded A2UI v1 message streams that draw the xds catalogs, to write an agent's messages from",
            },
            ...(preview
              ? [
                  {
                    label: "Live web design preview",
                    url: preview,
                    description: "every web component rendered together in light and dark modes",
                  },
                ]
              : []),
          ],
          // A component page's chips repeat its Platforms section, which says it in words, and
          // the index's filter buttons and legend mean nothing in text. Its table stays. Of the
          // preview tabs, the pictures of one mode stay, with their captions.
          customSelectors: {
            all: [
              ".platforms",
              ".matrix__filter",
              ".matrix__count",
              ".matrix__legend",
              ".preview__tabs",
              ".preview__badge",
              ".capture__play",
              ".capture__clip",
              '.capture__media[data-mode="dark"]',
            ],
          },
        }),
      ],
      sidebar: [
        {
          label: "Start",
          translations: { ko: "시작하기" },
          items: [
            { slug: "why-xds", translations: { ko: "왜 xds인가" } },
            { slug: "getting-started" },
          ],
        },
        {
          label: "Libraries",
          translations: { ko: "라이브러리" },
          items: [{ autogenerate: { directory: "libraries" } }],
        },
        {
          label: "CLI",
          items: [{ autogenerate: { directory: "cli" } }],
        },
        {
          label: "Design system",
          translations: { ko: "디자인 시스템" },
          items: [{ autogenerate: { directory: "design-system" } }],
        },
        {
          label: "Tokens",
          translations: { ko: "토큰" },
          items: [{ autogenerate: { directory: "tokens" } }],
        },
        {
          label: "Components",
          translations: { ko: "컴포넌트" },
          items: [
            // Every component on one page, as the web app shows it.
            ...(preview
              ? [{ label: "Design preview", translations: { ko: "디자인 프리뷰" }, link: preview }]
              : []),
            { autogenerate: { directory: "components" } },
          ],
        },
        {
          label: "Hosting this site",
          translations: { ko: "사이트 호스팅" },
          items: [{ slug: "hosting" }],
        },
      ],
    }),
    react(),
    demoFrames(),
    cleanSitemap(contentDir),
  ],
  // The touch-only components' examples draw @acme/ui-native with react-native-web.
  vite: { plugins: [reactNativeWebPlugin(), tailwindcss()] },
});
