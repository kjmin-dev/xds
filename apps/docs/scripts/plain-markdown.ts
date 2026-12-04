// What the `.md` endpoints (src/pages/[...slug].md.ts) publish for agents and plain-text readers:
// every English page's body turned from MDX or generated Markdown into plain Markdown, without
// browser-only frames, Astro components, or visual-only swatches.

import { type CapturePages, capturesMarkdown } from "./capture-pages.ts";
import { matrixMarkdown, type Platforms } from "./platforms.ts";

/** Whether a Starlight docs entry belongs to the default English locale rather than `/ko/`. */
export const isEnglishDoc = (id: string) => id !== "ko" && !id.startsWith("ko/");

/**
 * The live-example frame written into generated Markdown guides (`<!-- demo: <name> -->`).
 * `data-demo` stays the first attribute on the iframe so `scripts/demo-frames.ts` finds it.
 */
export const demoFrame = (_: string, name: string) =>
  `<div style="border: 1px solid var(--sl-color-hairline); border-radius: var(--acme-radius-lg); overflow: hidden"><iframe data-demo="${name}" title="${name} example" src="/demo/${name}/" style="display: block; width: 100%; height: 8rem; border: 0"></iframe></div>`;

export function plainMarkdown(
  body: string,
  { captures, platforms }: { captures: CapturePages; platforms: Platforms },
): string {
  return body
    .replace(/^import .* from "(@astrojs\/starlight\/components|.*\.astro)";$/gm, "")
    .replace(/^The frame above shows .*$/gm, "")
    .replace(/^\{\/\*.*\*\/\}$/gm, "")
    .replace(/^\s*<(Demo|PhoneDemo|Platforms) .*\/>$/gm, "")
    .replace(/^<div style="[^"]*"><iframe data-demo="[^"]*"[^>]*><\/iframe><\/div>$/gm, "")
    .replace(/^<\/?CardGrid>$/gm, "")
    .replace(/^<Tabs(?:\s+[^>]*)?>$/gm, "")
    .replace(/^<\/Tabs>$/gm, "")
    .replace(
      /^ {2}<TabItem label="([^"]+)"[^>]*>\n([\s\S]*?)\n {2}<\/TabItem>$/gm,
      (_, label: string, content: string) =>
        `\n### ${label}\n\n${content.replace(/^ {4}/gm, "")}\n`,
    )
    .replace(
      /^ {2}<Card title="([^"]+)"[^>]*>\n([\s\S]*?)\n {2}<\/Card>$/gm,
      (_, title: string, content: string) => `\n## ${title}\n\n${content.replace(/^ {4}/gm, "")}\n`,
    )
    .replace(/^<PreviewTabs name="([^"]+)">$/gm, (_, name: string) => {
      const page = captures[name];
      return page ? capturesMarkdown(page) : "";
    })
    .replace(/^<\/PreviewTabs>$/gm, "")
    .replace(/^<ComponentMatrix \/>$/gm, () => matrixMarkdown(platforms))
    .replace(/<span class="swatch"[^>]*><\/span>/g, "")
    .replace(
      /<span class="pill pill--option"[^>]*>([^<]*)<span class="sr-only">\.<\/span><\/span> /g,
      "$1: ",
    )
    .replace(/<span class="pill"[^>]*>([^<]*)<span class="sr-only">\.<\/span><\/span>/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
