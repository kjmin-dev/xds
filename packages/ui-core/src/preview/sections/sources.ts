import type { SourceItem } from "../../sources.ts";
import { el, keep, ui } from "../kit.ts";

const ITEMS: readonly SourceItem[] = [
  {
    id: "tokens",
    title: "Design Tokens Format",
    url: "https://tr.designtokens.org/format/",
    snippet: "Community group specification for vendor-neutral design tokens.",
  },
  {
    id: "aria",
    title: "WAI-ARIA Authoring Practices",
    domain: "w3.org",
    snippet: "Patterns for disclosure, log regions, and accessible controls.",
  },
  // With neither a domain nor a snippet it has no preview.
  { id: "notes", title: "Meeting notes" },
];

export const sources = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-6" },
    ui.Sources({ label: "Sources", items: ITEMS, variant: "inline", onSelect: keep }),
    ui.Sources({ label: "Referenced docs", items: ITEMS, variant: "list", onSelect: keep }),
  ),
];
