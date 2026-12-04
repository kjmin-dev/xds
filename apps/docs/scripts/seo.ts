// Search and generative-engine optimization helpers for the documentation site:
//
// - `robotsTxt`: generates `/robots.txt` pointing to the site's sitemap index.
// - `cleanSitemap`: strips `noindex` demo frame pages and untranslated `/ko/` fallback pages from
//   the generated `sitemap-*.xml` files, along with `xhtml:link` alternates pointing to them.
// - `jsonLdForPage`: builds structured data (`WebSite` + `SoftwareApplication` on the homepage,
//   `TechArticle` + `BreadcrumbList` on documentation pages) for search engines and answer engines.
// - `componentDescription`: builds search-friendly meta descriptions for component pages.

import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

export const SITE_NAME = "xds";
export const REPOSITORY = "https://github.com/kjmin-dev/xds";
export const AUTHOR = { name: "Kyoungjun Min", url: "https://github.com/kjmin-dev" } as const;

export const OG_IMAGE_PATH = "/og-image.png";
export const OG_IMAGE_WIDTH = "1200";
export const OG_IMAGE_HEIGHT = "630";
export const OG_IMAGE_ALT =
  "xds — One design system across React, Solid, Vue, Svelte, React Native, Compose, Flutter, SwiftUI, and GPUI.";

export const HOME_TITLE = {
  en: "xds — One Design System Across Web, Mobile, and Desktop Stacks",
  ko: "xds — 서로 다른 스택에, 하나의 디자인 시스템",
} as const;

const SECTION_META: Record<string, { en: string; ko: string; path?: string }> = {
  cli: { en: "CLI", ko: "CLI", path: "/cli/install/" },
  components: { en: "Components", ko: "컴포넌트", path: "/components/" },
  "design-system": { en: "Design system", ko: "디자인 시스템", path: "/design-system/overview/" },
  "getting-started": { en: "Getting started", ko: "시작하기" },
  hosting: { en: "Hosting this site", ko: "사이트 호스팅" },
  libraries: { en: "Libraries", ko: "라이브러리", path: "/libraries/overview/" },
  tokens: { en: "Tokens", ko: "토큰", path: "/tokens/colors/" },
  "why-xds": { en: "Why xds", ko: "왜 xds인가" },
};

/** Normalizes a URL pathname to start and end with `/` (root stays `/`). */
export function normalizePath(pathname: string): string {
  const withLead = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (withLead === "/") return "/";
  return withLead.endsWith("/") ? withLead : `${withLead}/`;
}

/** Whether a pathname is a standalone demo iframe page (`noindex`, embedded on component pages). */
export function isDemoPathname(pathname: string): boolean {
  const normalized = normalizePath(pathname);
  return normalized.startsWith("/demo/") || normalized.startsWith("/demo-native/");
}

/** Removes a leading locale segment (for example `/ko/getting-started/` -> `/getting-started/`). */
export function stripLocalePrefix(pathname: string, locale: string): string {
  const normalized = normalizePath(pathname);
  const prefix = `/${locale}/`;
  if (normalized === prefix) return "/";
  if (normalized.startsWith(prefix)) return `/${normalized.slice(prefix.length)}`;
  return normalized;
}

/** Converts an Astro content entry id (such as `ko`, `ko/getting-started`) to its normalized URL path. */
export function entryIdToPath(id: string): string {
  const clean = id.replace(/\.(?:md|mdx)$/i, "").replace(/\\/g, "/");
  if (clean === "" || clean === "index") return "/";
  if (clean.endsWith("/index")) return normalizePath(clean.slice(0, -"/index".length));
  return normalizePath(clean);
}

/** Collects normalized URL paths for all actual Korean translations under `<contentRoot>/ko`. */
export async function translatedKoPaths(contentRoot: string): Promise<Set<string>> {
  const koRoot = join(contentRoot, "ko");
  const paths = new Set<string>();
  let entries;
  try {
    entries = await readdir(koRoot, { withFileTypes: true, recursive: true });
  } catch {
    return paths;
  }
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(?:md|mdx)$/i.test(entry.name)) continue;
    const rel = relative(contentRoot, join(entry.parentPath, entry.name));
    paths.add(entryIdToPath(rel));
  }
  return paths;
}

/**
 * Whether a URL pathname must stay out of search engine sitemaps: demo iframe pages (`noindex`)
 * and untranslated `/ko/` fallback pages that duplicate English pages verbatim.
 */
export function shouldExcludeFromSitemap(
  pathname: string,
  translatedKo: ReadonlySet<string>,
): boolean {
  const normalized = normalizePath(pathname);
  if (isDemoPathname(normalized)) return true;
  if (normalized === "/ko/" || normalized.startsWith("/ko/")) {
    return !translatedKo.has(normalized);
  }
  return false;
}

/**
 * Removes excluded `<url>` blocks and broken `<xhtml:link>` alternates from an XML sitemap.
 * Single-language `<url>` blocks drop redundant `<xhtml:link>` entries once no translated
 * sibling remains.
 */
export function pruneSitemapXml(
  xml: string,
  translatedKo: ReadonlySet<string>,
): { xml: string; removedUrls: number; removedAlternates: number } {
  let removedUrls = 0;
  let removedAlternates = 0;

  const updated = xml.replace(/<url>[\s\S]*?<\/url>/g, (block) => {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (!loc) return block;
    const locPath = new URL(loc).pathname;
    if (shouldExcludeFromSitemap(locPath, translatedKo)) {
      removedUrls++;
      return "";
    }

    let keptAlternates = 0;
    const pruned = block.replace(/<xhtml:link\b[^>]*\bhref="([^"]+)"[^>]*\/>/g, (tag, href) => {
      const altPath = new URL(href).pathname;
      if (shouldExcludeFromSitemap(altPath, translatedKo)) {
        removedAlternates++;
        return "";
      }
      keptAlternates++;
      return tag;
    });

    // When only one locale remains for a URL, omit `<xhtml:link>` rather than listing self-only hreflang.
    if (keptAlternates === 1) {
      removedAlternates++;
      return pruned.replace(/<xhtml:link\b[^>]*\/>/g, "");
    }
    return pruned;
  });

  return { xml: updated, removedUrls, removedAlternates };
}

/** Formats `/robots.txt` for the configured `site` origin. */
export function robotsTxt(site: URL): string {
  // Keep `/demo/` crawlable so search engines can render component-page iframes and observe the
  // pages' own `<meta name="robots" content="noindex">` directive.
  return `User-agent: *\nAllow: /\n\nSitemap: ${new URL("/sitemap-index.xml", site).href}\n`;
}

/** Builds a descriptive, search-friendly meta description for a component page. */
export function componentDescription(name: string, summary: string, clients: string[]): string {
  const cleanSummary = summary.trim().replace(/\.?$/, ".");
  if (clients.length === 0) return `${name} component in xds. ${cleanSummary}`;
  const formatted =
    clients.length === 1
      ? clients[0]
      : `${clients.slice(0, -1).join(", ")}, and ${clients[clients.length - 1]}`;
  const full = `${name} component in xds. ${cleanSummary} Available for ${formatted}.`;
  if (full.length <= 185) return full;
  return `${name} component in xds. ${cleanSummary} Shared contract across ${clients.length} clients.`;
}

export type JsonLdInput = {
  pathname: string;
  site: URL;
  title: string;
  description: string;
  lang: string;
  isHome: boolean;
  version?: string;
};

/**
 * Builds Schema.org JSON-LD (`@graph`) for a documentation page:
 * - Homepages emit `WebSite` and `SoftwareApplication` so search and answer engines disambiguate
 *   xds from Envoy/gRPC xDS and understand its supported stacks and license.
 * - Inner pages emit `TechArticle` and `BreadcrumbList`.
 */
export function jsonLdForPage(input: JsonLdInput): Record<string, unknown> {
  const localeKey = input.lang === "ko" ? "ko" : "en";
  const pagePath = normalizePath(input.pathname);
  const pageUrl = new URL(pagePath, input.site).href;
  const rootUrl = new URL("/", input.site).href;
  const homeUrl = new URL(localeKey === "ko" ? "/ko/" : "/", input.site).href;
  const imageUrl = new URL(OG_IMAGE_PATH, input.site).href;

  if (input.isHome) {
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": `${homeUrl}#website`,
          name: SITE_NAME,
          alternateName: "xds Design System",
          url: homeUrl,
          inLanguage: input.lang,
          description: input.description,
          publisher: { "@type": "Person", ...AUTHOR },
        },
        {
          "@type": ["SoftwareApplication", "SoftwareSourceCode"],
          "@id": `${rootUrl}#software`,
          name: SITE_NAME,
          alternateName: "xds Cross-Platform Design System",
          description: input.description,
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Web, iOS, Android, macOS, Windows, Linux",
          url: rootUrl,
          codeRepository: REPOSITORY,
          sameAs: [REPOSITORY],
          license: "https://opensource.org/licenses/MIT",
          image: imageUrl,
          programmingLanguage: [
            "TypeScript",
            "JavaScript",
            "Rust",
            "Kotlin",
            "Dart",
            "Swift",
            "CSS",
          ],
          author: { "@type": "Person", ...AUTHOR },
          ...(input.version ? { softwareVersion: input.version } : {}),
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
        },
      ],
    };
  }

  const unprefixed = localeKey === "ko" ? stripLocalePrefix(pagePath, "ko") : pagePath;
  const segments = unprefixed.split("/").filter(Boolean);
  const breadcrumbItems: Record<string, unknown>[] = [
    {
      "@type": "ListItem",
      position: 1,
      name: localeKey === "ko" ? "홈" : "Home",
      item: homeUrl,
    },
  ];
  let cumulative = localeKey === "ko" ? "/ko" : "";
  for (const [index, segment] of segments.entries()) {
    cumulative += `/${segment}`;
    const isLast = index === segments.length - 1;
    const section = SECTION_META[segment];
    const label = isLast
      ? input.title
      : section
        ? section[localeKey]
        : segment.replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase());
    // Section directories without an index page point to their landing page instead of 404;
    // skip the intermediate step when this page already is that landing page.
    const targetPath = !isLast && section?.path ? section.path : `${cumulative}/`;
    if (!isLast && targetPath === pagePath) continue;
    breadcrumbItems.push({
      "@type": "ListItem",
      position: breadcrumbItems.length + 1,
      name: label,
      item: new URL(targetPath, input.site).href,
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: input.title,
        description: input.description,
        url: pageUrl,
        inLanguage: input.lang,
        image: imageUrl,
        author: { "@type": "Person", ...AUTHOR },
        isPartOf: {
          "@type": "WebSite",
          "@id": `${homeUrl}#website`,
          name: SITE_NAME,
          url: homeUrl,
        },
        mainEntityOfPage: pageUrl,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems,
      },
    ],
  };
}

/** Resolves `apps/docs` whether called from the repository root or from inside `apps/docs`. */
export function docsRoot(): string {
  const cwd = process.cwd();
  if (existsSync(join(cwd, "src/content/docs"))) return cwd;
  return join(cwd, "apps/docs");
}

export type HeadEntry = {
  tag: "title" | "base" | "link" | "style" | "meta" | "script" | "noscript" | "template";
  attrs?: Record<string, string | boolean | undefined>;
  content?: string;
};

export type RouteSeoOptions = {
  pathname: string;
  site?: URL;
  title: string;
  description: string;
  lang: string;
  locale?: string;
  isHome: boolean;
  isFallback: boolean;
  translatedKo: ReadonlySet<string>;
  version?: string;
};

/**
 * Mutates a Starlight page's `head` array in place for search and social sharing:
 * - Gives homepages a descriptive `<title>`, `og:title`, and `og:type="website"`.
 * - Marks untranslated locale fallback pages `noindex, follow` with a canonical to the default
 *   locale, and strips `hreflang` alternates whenever no translation exists for the page.
 * - Injects Schema.org JSON-LD structured data on indexable pages.
 */
export function applyRouteSeo(head: HeadEntry[], options: RouteSeoOptions): void {
  const localeKey = options.lang === "ko" ? "ko" : "en";
  const pagePath = normalizePath(options.pathname);
  const englishPath = options.locale ? stripLocalePrefix(pagePath, options.locale) : pagePath;
  const koPath = englishPath === "/" ? "/ko/" : `/ko${englishPath}`;
  const hasTranslation = options.translatedKo.has(koPath);

  if (options.isHome && !options.isFallback) {
    const homeTitle = HOME_TITLE[localeKey];
    const titleTag = head.find((entry) => entry.tag === "title");
    if (titleTag) titleTag.content = homeTitle;
    const ogTitle = head.find(
      (entry) => entry.tag === "meta" && entry.attrs?.property === "og:title",
    );
    if (ogTitle?.attrs) ogTitle.attrs.content = homeTitle;
    const ogType = head.find(
      (entry) => entry.tag === "meta" && entry.attrs?.property === "og:type",
    );
    if (ogType?.attrs) ogType.attrs.content = "website";
  }

  if (options.isFallback || !hasTranslation) {
    for (let i = head.length - 1; i >= 0; i--) {
      const entry = head[i];
      if (entry?.tag === "link" && entry.attrs?.rel === "alternate" && entry.attrs.hreflang) {
        head.splice(i, 1);
      }
    }
  }

  if (options.isFallback) {
    if (options.site && options.locale) {
      const canonicalHref = new URL(englishPath, options.site).href;
      const canonicalTag = head.find(
        (entry) => entry.tag === "link" && entry.attrs?.rel === "canonical",
      );
      if (canonicalTag?.attrs) canonicalTag.attrs.href = canonicalHref;
      const ogUrl = head.find(
        (entry) => entry.tag === "meta" && entry.attrs?.property === "og:url",
      );
      if (ogUrl?.attrs) ogUrl.attrs.content = canonicalHref;
    }
    const ogLocale = head.find(
      (entry) => entry.tag === "meta" && entry.attrs?.property === "og:locale",
    );
    if (ogLocale?.attrs) ogLocale.attrs.content = "en";
    const robots = head.find((entry) => entry.tag === "meta" && entry.attrs?.name === "robots");
    if (robots?.attrs) robots.attrs.content = "noindex, follow";
    else head.push({ tag: "meta", attrs: { name: "robots", content: "noindex, follow" } });
    return;
  }

  if (options.site) {
    const graph = jsonLdForPage({
      pathname: pagePath,
      site: options.site,
      title: options.isHome ? HOME_TITLE[localeKey] : options.title,
      description: options.description,
      lang: options.lang,
      isHome: options.isHome,
      version: options.version,
    });
    head.push({
      tag: "script",
      attrs: { type: "application/ld+json" },
      // Escape `<` so no string value can close the surrounding `<script>` tag.
      content: JSON.stringify(graph).replaceAll("<", "\\u003c"),
    });
  }
}

/**
 * Post-build Astro integration that prunes `noindex` demo pages and untranslated `/ko/` fallback
 * pages from Starlight's generated `sitemap-*.xml` files.
 */
export function cleanSitemap(contentRoot: string): AstroIntegration {
  return {
    name: "clean-sitemap",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const distRoot = fileURLToPath(dir);
        const translatedKo = await translatedKoPaths(contentRoot);
        const files = (await readdir(distRoot)).filter(
          (name) => /^sitemap-\d+\.xml$/.test(name) && name !== "sitemap-index.xml",
        );
        let removedUrls = 0;
        let removedAlternates = 0;
        for (const name of files) {
          const file = join(distRoot, name);
          const before = await readFile(file, "utf8");
          const result = pruneSitemapXml(before, translatedKo);
          removedUrls += result.removedUrls;
          removedAlternates += result.removedAlternates;
          if (result.xml !== before) await writeFile(file, result.xml);
        }
        logger.info(
          `pruned ${removedUrls} non-indexable URLs and ${removedAlternates} fallback hreflang links from sitemap`,
        );
      },
    },
  };
}
