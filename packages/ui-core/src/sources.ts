export type SourcesVariant = "inline" | "list";

export type SourceItem = {
  id: string;
  title: string;
  url?: string;
  domain?: string;
  snippet?: string;
};

export type SourcesBaseProps = {
  label: string;
  items: readonly SourceItem[];
  variant?: SourcesVariant;
};

export const SOURCES_PARTS = {
  root: "acme-sources",
  header: "acme-sources__header",
  label: "acme-sources__label",
  count: "acme-sources__count",
  list: "acme-sources__list",
  item: "acme-sources__item",
  button: "acme-sources__button",
  index: "acme-sources__index",
  content: "acme-sources__content",
  title: "acme-sources__title",
  domain: "acme-sources__domain",
  snippet: "acme-sources__snippet",
  preview: "acme-sources__preview",
} as const;

export function sourceDomain(item: SourceItem): string | undefined {
  if (item.domain) return item.domain;
  if (!item.url) return undefined;
  try {
    return new URL(item.url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/**
 * Whether an inline citation has a preview. A source with neither a domain nor a snippet has only
 * its title, which the citation shows already.
 */
export function hasSourcePreview(item: SourceItem): boolean {
  return Boolean(item.snippet || sourceDomain(item));
}
