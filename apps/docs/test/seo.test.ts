import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import {
  applyRouteSeo,
  componentDescription,
  entryIdToPath,
  HOME_TITLE,
  type HeadEntry,
  isDemoPathname,
  jsonLdForPage,
  OG_IMAGE_PATH,
  pruneSitemapXml,
  robotsTxt,
  shouldExcludeFromSitemap,
  stripLocalePrefix,
  translatedKoPaths,
} from "../scripts/seo.ts";

const site = new URL("https://xds.studiocyf.app");
const translatedKo = new Set(["/ko/", "/ko/getting-started/"]);

function sampleHead(pathname: string, lang: string): HeadEntry[] {
  const url = new URL(pathname, site).href;
  const enPath = lang === "ko" ? stripLocalePrefix(pathname, "ko") : pathname;
  const koPath = enPath === "/" ? "/ko/" : `/ko${enPath}`;
  return [
    { tag: "title", content: "Page | xds" },
    { tag: "link", attrs: { rel: "canonical", href: url } },
    {
      tag: "link",
      attrs: { rel: "alternate", hreflang: "en", href: new URL(enPath, site).href },
    },
    {
      tag: "link",
      attrs: { rel: "alternate", hreflang: "ko", href: new URL(koPath, site).href },
    },
    {
      tag: "link",
      attrs: { rel: "alternate", hreflang: "x-default", href: new URL(enPath, site).href },
    },
    { tag: "meta", attrs: { property: "og:title", content: "Page" } },
    { tag: "meta", attrs: { property: "og:type", content: "article" } },
    { tag: "meta", attrs: { property: "og:url", content: url } },
    { tag: "meta", attrs: { property: "og:locale", content: lang } },
  ];
}

test("robotsTxt advertises the configured sitemap origin without blocking demo iframes", () => {
  const text = robotsTxt(site);
  assert.equal(
    text,
    "User-agent: *\nAllow: /\n\nSitemap: https://xds.studiocyf.app/sitemap-index.xml\n",
  );
  assert.ok(!text.includes("Disallow: /demo"));
});

test("pathname helpers classify demos, locales, and entry ids consistently", () => {
  assert.equal(isDemoPathname("/demo/button/"), true);
  assert.equal(isDemoPathname("/demo-native/top-bar"), true);
  assert.equal(isDemoPathname("/components/button/"), false);
  assert.equal(stripLocalePrefix("/ko/", "ko"), "/");
  assert.equal(stripLocalePrefix("/ko/cli/agents/", "ko"), "/cli/agents/");
  assert.equal(entryIdToPath("index.mdx"), "/");
  assert.equal(entryIdToPath("ko/index.mdx"), "/ko/");
  assert.equal(entryIdToPath("ko/getting-started.mdx"), "/ko/getting-started/");
  assert.equal(shouldExcludeFromSitemap("/demo/button/", translatedKo), true);
  assert.equal(shouldExcludeFromSitemap("/ko/cli/agents/", translatedKo), true);
  assert.equal(shouldExcludeFromSitemap("/ko/", translatedKo), false);
  assert.equal(shouldExcludeFromSitemap("/ko/getting-started/", translatedKo), false);
  assert.equal(shouldExcludeFromSitemap("/cli/agents/", translatedKo), false);
});

test("pruneSitemapXml drops demo pages, untranslated ko fallbacks, and broken hreflang links", () => {
  const input = [
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    '<url><loc>https://xds.studiocyf.app/</loc><xhtml:link rel="alternate" hreflang="en" href="https://xds.studiocyf.app/"/><xhtml:link rel="alternate" hreflang="ko" href="https://xds.studiocyf.app/ko/"/></url>',
    '<url><loc>https://xds.studiocyf.app/ko/</loc><xhtml:link rel="alternate" hreflang="en" href="https://xds.studiocyf.app/"/><xhtml:link rel="alternate" hreflang="ko" href="https://xds.studiocyf.app/ko/"/></url>',
    '<url><loc>https://xds.studiocyf.app/cli/agents/</loc><xhtml:link rel="alternate" hreflang="en" href="https://xds.studiocyf.app/cli/agents/"/><xhtml:link rel="alternate" hreflang="ko" href="https://xds.studiocyf.app/ko/cli/agents/"/></url>',
    '<url><loc>https://xds.studiocyf.app/ko/cli/agents/</loc><xhtml:link rel="alternate" hreflang="en" href="https://xds.studiocyf.app/cli/agents/"/><xhtml:link rel="alternate" hreflang="ko" href="https://xds.studiocyf.app/ko/cli/agents/"/></url>',
    "<url><loc>https://xds.studiocyf.app/demo/button/</loc></url>",
    "<url><loc>https://xds.studiocyf.app/demo-native/top-bar/</loc></url>",
    "</urlset>",
  ].join("");

  const { xml, removedUrls, removedAlternates } = pruneSitemapXml(input, translatedKo);
  assert.equal(removedUrls, 3);
  assert.equal(removedAlternates, 2);
  assert.ok(xml.includes("<loc>https://xds.studiocyf.app/</loc>"));
  assert.ok(
    xml.includes(
      '<xhtml:link rel="alternate" hreflang="ko" href="https://xds.studiocyf.app/ko/"/>',
    ),
  );
  assert.ok(xml.includes("<loc>https://xds.studiocyf.app/cli/agents/</loc></url>"));
  assert.ok(!xml.includes("/ko/cli/agents/"));
  assert.ok(!xml.includes("/demo/button/"));
  assert.ok(!xml.includes("/demo-native/top-bar/"));
});

test("applyRouteSeo enriches homepage titles, og:type, and structured data while preserving valid hreflang", () => {
  const head = sampleHead("/", "en");
  applyRouteSeo(head, {
    pathname: "/",
    site,
    title: "xds",
    description: "One cross-platform design system.",
    lang: "en",
    isHome: true,
    isFallback: false,
    translatedKo,
    version: "1.2.0",
  });

  assert.equal(head.find((e) => e.tag === "title")?.content, HOME_TITLE.en);
  assert.equal(
    head.find((e) => e.tag === "meta" && e.attrs?.property === "og:title")?.attrs?.content,
    HOME_TITLE.en,
  );
  assert.equal(
    head.find((e) => e.tag === "meta" && e.attrs?.property === "og:type")?.attrs?.content,
    "website",
  );
  const hreflangs = head.filter((e) => e.tag === "link" && e.attrs?.hreflang);
  assert.equal(hreflangs.length, 3);

  const ldTag = head.find((e) => e.tag === "script" && e.attrs?.type === "application/ld+json");
  assert.ok(ldTag?.content);
  const parsed = JSON.parse(ldTag.content) as { "@graph": Record<string, unknown>[] };
  assert.equal(parsed["@graph"][0]?.["@type"], "WebSite");
  assert.deepEqual(parsed["@graph"][1]?.["@type"], ["SoftwareApplication", "SoftwareSourceCode"]);
  assert.equal(parsed["@graph"][1]?.softwareVersion, "1.2.0");
  assert.equal(parsed["@graph"][1]?.image, `https://xds.studiocyf.app${OG_IMAGE_PATH}`);
});

test("applyRouteSeo marks untranslated ko fallbacks noindex with English canonical and no JSON-LD", () => {
  const head = sampleHead("/ko/cli/agents/", "ko");
  applyRouteSeo(head, {
    pathname: "/ko/cli/agents/",
    site,
    title: "For scripts and agents",
    description: "CLI agents.",
    lang: "ko",
    locale: "ko",
    isHome: false,
    isFallback: true,
    translatedKo,
    version: "1.2.0",
  });

  assert.equal(
    head.find((e) => e.tag === "meta" && e.attrs?.name === "robots")?.attrs?.content,
    "noindex, follow",
  );
  assert.equal(
    head.find((e) => e.tag === "link" && e.attrs?.rel === "canonical")?.attrs?.href,
    "https://xds.studiocyf.app/cli/agents/",
  );
  assert.equal(
    head.find((e) => e.tag === "meta" && e.attrs?.property === "og:url")?.attrs?.content,
    "https://xds.studiocyf.app/cli/agents/",
  );
  assert.equal(
    head.find((e) => e.tag === "meta" && e.attrs?.property === "og:locale")?.attrs?.content,
    "en",
  );
  assert.equal(head.filter((e) => e.tag === "link" && e.attrs?.hreflang).length, 0);
  assert.equal(
    head.some((e) => e.tag === "script" && e.attrs?.type === "application/ld+json"),
    false,
  );
});

test("applyRouteSeo removes hreflang on untranslated English pages and builds valid breadcrumbs", () => {
  const head = sampleHead("/libraries/web/", "en");
  applyRouteSeo(head, {
    pathname: "/libraries/web/",
    site,
    title: "Web (npm)",
    description: "Web packages for xds.",
    lang: "en",
    isHome: false,
    isFallback: false,
    translatedKo,
  });

  assert.equal(head.filter((e) => e.tag === "link" && e.attrs?.hreflang).length, 0);
  const ldTag = head.find((e) => e.tag === "script" && e.attrs?.type === "application/ld+json");
  assert.ok(ldTag?.content);
  const parsed = JSON.parse(ldTag.content) as {
    "@graph": [
      { "@type": string; headline: string },
      { "@type": string; itemListElement: { position: number; name: string; item: string }[] },
    ];
  };
  assert.equal(parsed["@graph"][0]["@type"], "TechArticle");
  assert.deepEqual(parsed["@graph"][1].itemListElement, [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://xds.studiocyf.app/" },
    {
      "@type": "ListItem",
      position: 2,
      name: "Libraries",
      item: "https://xds.studiocyf.app/libraries/overview/",
    },
    {
      "@type": "ListItem",
      position: 3,
      name: "Web (npm)",
      item: "https://xds.studiocyf.app/libraries/web/",
    },
  ]);

  // Landing pages do not duplicate themselves in the breadcrumb trail.
  const overview = jsonLdForPage({
    pathname: "/libraries/overview/",
    site,
    title: "xds as a library",
    description: "Overview.",
    lang: "en",
    isHome: false,
  }) as {
    "@graph": [unknown, { itemListElement: { position: number; name: string; item: string }[] }];
  };
  assert.deepEqual(overview["@graph"][1].itemListElement, [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://xds.studiocyf.app/" },
    {
      "@type": "ListItem",
      position: 2,
      name: "xds as a library",
      item: "https://xds.studiocyf.app/libraries/overview/",
    },
  ]);
});

test("componentDescription formats concise platform-aware meta descriptions", () => {
  const button = componentDescription("Button", "Triggers an action or toggles a state.", [
    "React",
    "Solid",
    "Vue",
    "Svelte",
    "GPUI",
    "React Native",
    "Compose",
    "Flutter",
    "SwiftUI",
  ]);
  assert.equal(
    button,
    "Button component in xds. Triggers an action or toggles a state. Available for React, Solid, Vue, Svelte, GPUI, React Native, Compose, Flutter, and SwiftUI.",
  );

  const longSummary = componentDescription(
    "DateRangePicker",
    "Selects a start and end date across two months with keyboard navigation, range highlighting, and locale-aware formatting.",
    ["React", "Solid", "Vue", "Svelte", "GPUI", "React Native", "Compose", "Flutter", "SwiftUI"],
  );
  assert.ok(longSummary.endsWith("Shared contract across 9 clients."), longSummary);
});

test("translatedKoPaths discovers the real Korean docs pages", async () => {
  const paths = await translatedKoPaths(join(import.meta.dirname, "../src/content/docs"));
  assert.equal(paths.has("/ko/"), true);
  assert.equal(paths.has("/ko/getting-started/"), true);
  assert.equal(paths.has("/ko/cli/agents/"), false);
});
