// A Markdown copy of every English page, for agents and anyone who wants the text without the
// site around it: the page's address with `.md` in place of the last slash, so
// `/components/button/` is also at `/components/button.md`.

import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import type { CapturePages } from "../../scripts/capture-pages.ts";
import { isEnglishDoc, plainMarkdown } from "../../scripts/plain-markdown.ts";
import type { Platforms } from "../../scripts/platforms.ts";
import captures from "../generated/captures.json";
import data from "../generated/platforms.json";

export const getStaticPaths: GetStaticPaths = async () => {
  const pages = await getCollection("docs", (entry) => isEnglishDoc(entry.id));
  return pages.map((entry) => ({
    params: { slug: entry.id === "index" ? "index" : entry.id },
    props: { entry },
  }));
};

export const GET: APIRoute = ({ props }) => {
  const { data: frontmatter, body } = props.entry;
  const text = plainMarkdown(body ?? "", {
    captures: captures as CapturePages,
    platforms: data as Platforms,
  });
  // A component page's generated description embeds its opening summary sentence; drop that
  // duplicate opening line when emitting the blockquote so the plain-Markdown copy does not repeat it.
  const opening = text.split("\n\n", 1)[0] ?? "";
  const repeatsOpening =
    Boolean(frontmatter.description) &&
    opening.length > 0 &&
    !opening.startsWith("#") &&
    Boolean(frontmatter.description?.includes(opening));
  const bodyText = repeatsOpening ? text.slice(opening.length).trimStart() : text;
  const description = frontmatter.description ? `> ${frontmatter.description}\n\n` : "";
  return new Response(`# ${frontmatter.title}\n\n${description}${bodyText}\n`, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
