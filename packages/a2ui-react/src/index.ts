// The xds catalogs for A2UI, drawn with the components of @acme/ui. An app gives them to A2UI's
// MessageProcessor beside the basic catalog, which lays them out, and draws each surface with
// the renderer's A2uiSurface:
//
//   const processor = new MessageProcessor([basicCatalog, xdsCatalog, xdsPointerCatalog]);
//
// `xdsBasicCatalog` is the basic catalog with its components drawn by xds where xds has them,
// for an agent that knows only the basic catalog. It takes the basic catalog's place:
//
//   const processor = new MessageProcessor([xdsBasicCatalog, xdsCatalog, xdsPointerCatalog]);
//
// The catalogs are the documents a2ui/catalog.ts writes from the component contract, so an
// agent prompted with a document reaches the same components here. See docs/a2ui-react.md.

import { Catalog, type CatalogApi } from "@a2ui/web_core";
import {
  type BadgeToneStyle,
  type BannerToneStyle,
  type ButtonVariantStyle,
  type CardVariantStyle,
  type ChipVariantStyle,
  type CustomBadgeTone,
  type CustomBannerTone,
  type CustomButtonVariant,
  type CustomCardVariant,
  type CustomChipVariant,
  type CustomTextVariant,
  type CustomTooltipVariant,
  isCustomBadgeTone,
  isCustomBannerTone,
  isCustomButtonVariant,
  isCustomCardVariant,
  isCustomChipVariant,
  isCustomTextVariant,
  isCustomTooltipVariant,
  type TextVariantStyle,
  type TooltipVariantStyle,
} from "@acme/ui";
import {
  CORE_CATALOG,
  type CatalogDocument,
  POINTER_CATALOG,
  type ResolvedProps,
  TOUCH_CATALOG,
} from "./generated/catalogs.ts";
import {
  CORE_VIEWS,
  createCoreViews,
  createPointerViews,
  implementations,
  POINTER_VIEWS,
  type Views,
} from "./implementations.tsx";

/**
 * A catalog document's components, with the document's ID, version, instructions and
 * definitions, so that what the renderer reports to an agent is the published document.
 */
function catalog<Name extends keyof ResolvedProps>(document: CatalogDocument, views: Views<Name>) {
  const loaded: CatalogApi = Catalog.fromJson(document);
  return loaded.withEntries(implementations(loaded.components, views), []);
}

/** The components every xds client has. */
export const xdsCatalog = catalog(CORE_CATALOG, CORE_VIEWS);

/** The components only clients with a pointer have, which the web libraries are. */
export const xdsPointerCatalog = catalog(POINTER_CATALOG, POINTER_VIEWS);

/** The catalogs' IDs, which an agent names in `createSurface` and `@catalogId`. */
export const XDS_CATALOG_ID = CORE_CATALOG.catalogId;
export const XDS_POINTER_CATALOG_ID = POINTER_CATALOG.catalogId;
export const XDS_TOUCH_CATALOG_ID = TOUCH_CATALOG.catalogId;

/**
 * The catalog documents, to put in an agent's prompt or to serve to it. The touch catalog has no
 * implementation on the web: its document is here for an agent that also draws on a phone.
 */
export const CATALOG_DOCUMENTS = {
  core: CORE_CATALOG,
  pointer: POINTER_CATALOG,
  touch: TOUCH_CATALOG,
} as const;

export { BASIC_DRAWN, BASIC_ICONS, BASIC_KEPT, xdsBasicCatalog } from "./basic.tsx";
export type { CatalogDocument, ResolvedProps } from "./generated/catalogs.ts";

const BUILT_IN_A2UI_PREFIX = "https://xds.studiocyf.app/a2ui/";
const BUILT_IN_BUTTON_VARIANTS = new Set(["primary", "secondary", "ghost", "danger"]);
const BUILT_IN_BADGE_TONES = new Set([
  "neutral",
  "accent",
  "success",
  "warning",
  "danger",
  "overlay",
]);
const BUILT_IN_BANNER_TONES = new Set(["info", "success", "warning", "danger"]);
const BUILT_IN_TEXT_VARIANTS = new Set([
  "display",
  "title",
  "heading",
  "body",
  "body-strong",
  "label",
  "detail",
  "footnote",
]);
const BUILT_IN_CARD_VARIANTS = new Set(["standard"]);
const BUILT_IN_CHIP_VARIANTS = new Set(["standard"]);
const BUILT_IN_TOOLTIP_VARIANTS = new Set(["standard"]);

export type ExtendXdsCatalogOptions = {
  /** Application-owned URI for the extended catalog. Must not reuse the built-in xds URI prefix. */
  catalogId: string;
  /** Optional project extension identifier recorded in catalog metadata. */
  extensionId?: string;
  /** Project-defined Button/IconButton variants to expose to A2UI agents. */
  variants?: readonly CustomButtonVariant[];
  /** Project-defined Badge tones to expose to A2UI agents. */
  badgeTones?: readonly CustomBadgeTone[];
  /** Project-defined Banner tones to expose to A2UI agents. */
  bannerTones?: readonly CustomBannerTone[];
  /** Project-defined Text variants to expose to A2UI agents. */
  textVariants?: readonly CustomTextVariant[];
  /** Project-defined Card variants to expose to A2UI agents. */
  cardVariants?: readonly CustomCardVariant[];
  /** Project-defined Chip variants to expose to A2UI agents. */
  chipVariants?: readonly CustomChipVariant[];
};

export type ExtendXdsPointerCatalogOptions = {
  /** Application-owned URI for the extended pointer catalog. Must not reuse the built-in xds URI prefix. */
  catalogId: string;
  /** Optional project extension identifier recorded in catalog metadata. */
  extensionId?: string;
  /** Project-defined Tooltip variants to expose to A2UI agents on pointer clients. */
  tooltipVariants?: readonly CustomTooltipVariant[];
};

export type ExtendedXdsCatalog = {
  readonly catalog: ReturnType<typeof catalog>;
  readonly document: CatalogDocument;
  readonly catalogId: string;
};

type SchemaPart = {
  properties?: Record<string, { enum?: string[]; description?: string }>;
};

function appendEnumValues(
  schema: { properties?: SchemaPart["properties"]; allOf?: SchemaPart[] } | undefined,
  propName: string,
  extraNames: string[],
  extraDocs: string,
  docsLabel: string,
) {
  if (!schema || extraNames.length === 0) return;
  const parts: SchemaPart[] = [
    ...(schema.properties ? [{ properties: schema.properties }] : []),
    ...(schema.allOf ?? []),
  ];
  for (const part of parts) {
    const prop = part.properties?.[propName];
    if (prop?.enum) {
      prop.enum = [...prop.enum, ...extraNames];
      if (extraDocs) {
        prop.description = prop.description
          ? `${prop.description} ${docsLabel}: ${extraDocs}`
          : `${docsLabel}: ${extraDocs}`;
      }
    }
  }
}

/**
 * Builds an opt-in extended A2UI catalog under an application-owned `catalogId`, exposing
 * registered project Button/IconButton variants, Badge tones, and Banner tones to A2UI schema
 * validation and React rendering without mutating `xdsCatalog` or `XDS_CATALOG_ID`.
 */
export function extendXdsCatalog(options: ExtendXdsCatalogOptions): ExtendedXdsCatalog {
  const {
    catalogId,
    extensionId,
    variants = [],
    badgeTones = [],
    bannerTones = [],
    textVariants = [],
    cardVariants = [],
    chipVariants = [],
  } = options;
  if (!catalogId || !/^https?:\/\/\S+$/.test(catalogId)) {
    throw new Error("extendXdsCatalog requires a valid http(s) catalogId URI");
  }
  if (catalogId.startsWith(BUILT_IN_A2UI_PREFIX)) {
    throw new Error(
      `extendXdsCatalog cannot reuse the built-in catalog namespace "${BUILT_IN_A2UI_PREFIX}"`,
    );
  }

  const byName = new Map<string, CustomButtonVariant>();
  for (const variant of variants) {
    if (!isCustomButtonVariant(variant)) {
      throw new Error("extendXdsCatalog received an invalid CustomButtonVariant descriptor");
    }
    if (BUILT_IN_BUTTON_VARIANTS.has(variant.name)) {
      throw new Error(`custom variant "${variant.name}" collides with a built-in Button variant`);
    }
    if (byName.has(variant.name)) {
      throw new Error(`duplicate custom variant "${variant.name}" in extendXdsCatalog`);
    }
    byName.set(variant.name, variant);
  }

  const badgesByName = new Map<string, CustomBadgeTone>();
  for (const tone of badgeTones) {
    if (!isCustomBadgeTone(tone)) {
      throw new Error("extendXdsCatalog received an invalid CustomBadgeTone descriptor");
    }
    if (BUILT_IN_BADGE_TONES.has(tone.name)) {
      throw new Error(`custom Badge tone "${tone.name}" collides with a built-in Badge tone`);
    }
    if (badgesByName.has(tone.name)) {
      throw new Error(`duplicate custom Badge tone "${tone.name}" in extendXdsCatalog`);
    }
    badgesByName.set(tone.name, tone);
  }

  const bannersByName = new Map<string, CustomBannerTone>();
  for (const tone of bannerTones) {
    if (!isCustomBannerTone(tone)) {
      throw new Error("extendXdsCatalog received an invalid CustomBannerTone descriptor");
    }
    if (BUILT_IN_BANNER_TONES.has(tone.name)) {
      throw new Error(`custom Banner tone "${tone.name}" collides with a built-in Banner tone`);
    }
    if (bannersByName.has(tone.name)) {
      throw new Error(`duplicate custom Banner tone "${tone.name}" in extendXdsCatalog`);
    }
    bannersByName.set(tone.name, tone);
  }

  const textsByName = new Map<string, CustomTextVariant>();
  for (const variant of textVariants) {
    if (!isCustomTextVariant(variant)) {
      throw new Error("extendXdsCatalog received an invalid CustomTextVariant descriptor");
    }
    if (BUILT_IN_TEXT_VARIANTS.has(variant.name)) {
      throw new Error(
        `custom Text variant "${variant.name}" collides with a built-in Text variant`,
      );
    }
    if (textsByName.has(variant.name)) {
      throw new Error(`duplicate custom Text variant "${variant.name}" in extendXdsCatalog`);
    }
    textsByName.set(variant.name, variant);
  }

  const cardsByName = new Map<string, CustomCardVariant>();
  for (const variant of cardVariants) {
    if (!isCustomCardVariant(variant)) {
      throw new Error("extendXdsCatalog received an invalid CustomCardVariant descriptor");
    }
    if (BUILT_IN_CARD_VARIANTS.has(variant.name)) {
      throw new Error(
        `custom Card variant "${variant.name}" collides with a built-in Card variant`,
      );
    }
    if (cardsByName.has(variant.name)) {
      throw new Error(`duplicate custom Card variant "${variant.name}" in extendXdsCatalog`);
    }
    cardsByName.set(variant.name, variant);
  }

  const chipsByName = new Map<string, CustomChipVariant>();
  for (const variant of chipVariants) {
    if (!isCustomChipVariant(variant)) {
      throw new Error("extendXdsCatalog received an invalid CustomChipVariant descriptor");
    }
    if (BUILT_IN_CHIP_VARIANTS.has(variant.name)) {
      throw new Error(
        `custom Chip variant "${variant.name}" collides with a built-in Chip variant`,
      );
    }
    if (chipsByName.has(variant.name)) {
      throw new Error(`duplicate custom Chip variant "${variant.name}" in extendXdsCatalog`);
    }
    chipsByName.set(variant.name, variant);
  }

  const extraNames = [...byName.keys()];
  const extraDocs = [...byName.values()]
    .filter((variant) => variant.description)
    .map((variant) => `\`${variant.name}\`: ${variant.description}`)
    .join(" ");
  const badgeNames = [...badgesByName.keys()];
  const badgeDocs = [...badgesByName.values()]
    .filter((tone) => tone.description)
    .map((tone) => `\`${tone.name}\`: ${tone.description}`)
    .join(" ");
  const bannerNames = [...bannersByName.keys()];
  const bannerDocs = [...bannersByName.values()]
    .filter((tone) => tone.description)
    .map((tone) => `\`${tone.name}\`: ${tone.description}`)
    .join(" ");
  const textNames = [...textsByName.keys()];
  const textDocs = [...textsByName.values()]
    .filter((variant) => variant.description)
    .map((variant) => `\`${variant.name}\`: ${variant.description}`)
    .join(" ");
  const cardNames = [...cardsByName.keys()];
  const cardDocs = [...cardsByName.values()]
    .filter((variant) => variant.description)
    .map((variant) => `\`${variant.name}\`: ${variant.description}`)
    .join(" ");
  const chipNames = [...chipsByName.keys()];
  const chipDocs = [...chipsByName.values()]
    .filter((variant) => variant.description)
    .map((variant) => `\`${variant.name}\`: ${variant.description}`)
    .join(" ");

  const cloned = structuredClone(CORE_CATALOG) as unknown as {
    $id: string;
    catalogId: string;
    components: Record<
      string,
      {
        properties?: SchemaPart["properties"];
        allOf?: SchemaPart[];
      }
    >;
    "x-xds-extension"?: unknown;
  };
  cloned.$id = catalogId;
  cloned.catalogId = catalogId;
  for (const componentName of ["Button", "IconButton"] as const) {
    appendEnumValues(
      cloned.components[componentName],
      "variant",
      extraNames,
      extraDocs,
      "Project variants",
    );
  }
  appendEnumValues(cloned.components.Badge, "tone", badgeNames, badgeDocs, "Project tones");
  appendEnumValues(cloned.components.Banner, "tone", bannerNames, bannerDocs, "Project tones");
  appendEnumValues(cloned.components.Text, "variant", textNames, textDocs, "Project variants");
  appendEnumValues(cloned.components.Card, "variant", cardNames, cardDocs, "Project variants");
  appendEnumValues(cloned.components.Chip, "variant", chipNames, chipDocs, "Project variants");
  cloned["x-xds-extension"] = {
    baseCatalogId: CORE_CATALOG.catalogId,
    ...(extensionId ? { extensionId } : {}),
    variants: {
      ...(extraNames.length > 0 ? { Button: extraNames, IconButton: extraNames } : {}),
      ...(badgeNames.length > 0 ? { Badge: badgeNames } : {}),
      ...(bannerNames.length > 0 ? { Banner: bannerNames } : {}),
      ...(textNames.length > 0 ? { Text: textNames } : {}),
      ...(cardNames.length > 0 ? { Card: cardNames } : {}),
      ...(chipNames.length > 0 ? { Chip: chipNames } : {}),
    },
  };

  const resolveVariant = (name: string | undefined): ButtonVariantStyle | undefined => {
    if (name === undefined) return undefined;
    return byName.get(name) ?? (name as ButtonVariantStyle);
  };
  const resolveBadge = (name: string | undefined): BadgeToneStyle | undefined => {
    if (name === undefined) return undefined;
    return badgesByName.get(name) ?? (name as BadgeToneStyle);
  };
  const resolveBanner = (name: string | undefined): BannerToneStyle | undefined => {
    if (name === undefined) return undefined;
    return bannersByName.get(name) ?? (name as BannerToneStyle);
  };
  const resolveText = (name: string | undefined): TextVariantStyle | undefined => {
    if (name === undefined) return undefined;
    return textsByName.get(name) ?? (name as TextVariantStyle);
  };
  const resolveCard = (name: string | undefined): CardVariantStyle | undefined => {
    if (name === undefined) return undefined;
    return cardsByName.get(name) ?? (name as CardVariantStyle);
  };
  const resolveChip = (name: string | undefined): ChipVariantStyle | undefined => {
    if (name === undefined) return undefined;
    return chipsByName.get(name) ?? (name as ChipVariantStyle);
  };

  const document = cloned as unknown as CatalogDocument;
  return {
    catalog: catalog(
      document,
      createCoreViews(
        resolveVariant,
        resolveBadge,
        resolveBanner,
        resolveText,
        resolveCard,
        resolveChip,
      ),
    ),
    document,
    catalogId,
  };
}

/**
 * Builds an opt-in extended pointer A2UI catalog under an application-owned `catalogId`, exposing
 * registered project Tooltip variants without mutating `xdsPointerCatalog`.
 */
export function extendXdsPointerCatalog(
  options: ExtendXdsPointerCatalogOptions,
): ExtendedXdsCatalog {
  const { catalogId, extensionId, tooltipVariants = [] } = options;
  if (!catalogId || !/^https?:\/\/\S+$/.test(catalogId)) {
    throw new Error("extendXdsPointerCatalog requires a valid http(s) catalogId URI");
  }
  if (catalogId.startsWith(BUILT_IN_A2UI_PREFIX)) {
    throw new Error(
      `extendXdsPointerCatalog cannot reuse the built-in catalog namespace "${BUILT_IN_A2UI_PREFIX}"`,
    );
  }

  const tooltipsByName = new Map<string, CustomTooltipVariant>();
  for (const variant of tooltipVariants) {
    if (!isCustomTooltipVariant(variant)) {
      throw new Error(
        "extendXdsPointerCatalog received an invalid CustomTooltipVariant descriptor",
      );
    }
    if (BUILT_IN_TOOLTIP_VARIANTS.has(variant.name)) {
      throw new Error(
        `custom Tooltip variant "${variant.name}" collides with a built-in Tooltip variant`,
      );
    }
    if (tooltipsByName.has(variant.name)) {
      throw new Error(
        `duplicate custom Tooltip variant "${variant.name}" in extendXdsPointerCatalog`,
      );
    }
    tooltipsByName.set(variant.name, variant);
  }

  const tooltipNames = [...tooltipsByName.keys()];
  const tooltipDocs = [...tooltipsByName.values()]
    .filter((variant) => variant.description)
    .map((variant) => `\`${variant.name}\`: ${variant.description}`)
    .join(" ");

  const cloned = structuredClone(POINTER_CATALOG) as unknown as {
    $id: string;
    catalogId: string;
    components: Record<
      string,
      {
        properties?: SchemaPart["properties"];
        allOf?: SchemaPart[];
      }
    >;
    "x-xds-extension"?: unknown;
  };
  cloned.$id = catalogId;
  cloned.catalogId = catalogId;
  appendEnumValues(
    cloned.components.Tooltip,
    "variant",
    tooltipNames,
    tooltipDocs,
    "Project variants",
  );
  cloned["x-xds-extension"] = {
    baseCatalogId: POINTER_CATALOG.catalogId,
    ...(extensionId ? { extensionId } : {}),
    variants: tooltipNames.length > 0 ? { Tooltip: tooltipNames } : {},
  };

  const resolveTooltip = (name: string | undefined): TooltipVariantStyle | undefined => {
    if (name === undefined) return undefined;
    return tooltipsByName.get(name) ?? (name as TooltipVariantStyle);
  };

  const document = cloned as unknown as CatalogDocument;
  return {
    catalog: catalog(document, createPointerViews(resolveTooltip)),
    document,
    catalogId,
  };
}

export type SubsetXdsCatalogOptions = {
  /** Component names to keep in the sub-catalog (for example `["Card", "Text", "Button"]`). */
  components: readonly string[];
  /** Optional application-owned URI for the sub-catalog. Must not reuse the built-in xds URI prefix. */
  catalogId?: string;
  /** Optional base catalog to subset; defaults to `xdsCatalog` (`CORE_CATALOG`). */
  base?: ExtendedXdsCatalog;
};

function filterAccessibilityInstructions(
  instructions: string,
  selected: ReadonlySet<string>,
): string {
  const marker = "## Accessibility\n\n";
  const index = instructions.indexOf(marker);
  if (index === -1) return instructions;
  const head = instructions.slice(0, index);
  const tail = instructions.slice(index + marker.length);
  const kept = tail.split("\n").filter((line) => {
    const match = /^- ([A-Za-z0-9_]+):/.exec(line);
    return match?.[1] ? selected.has(match[1]) : true;
  });
  const trimmed = kept.join("\n").trim();
  return trimmed.length > 0 ? `${head}${marker}${trimmed}` : head.trimEnd();
}

/**
 * Returns a cloned A2UI catalog document narrowed to `components`, trimming the
 * `## Accessibility` section of `instructions` to match and recording `x-xds-subset` metadata.
 */
export function subsetCatalogDocument(
  document: CatalogDocument,
  components: readonly string[],
  catalogId?: string,
): CatalogDocument {
  const requested = [
    ...new Set(components.map((name) => name.trim()).filter((name) => name.length > 0)),
  ];
  if (requested.length === 0) {
    throw new Error("subsetCatalogDocument requires at least one component name");
  }
  const sourceComponents = document.components as Record<string, unknown>;
  for (const name of requested) {
    if (!Object.prototype.hasOwnProperty.call(sourceComponents, name)) {
      throw new Error(`unknown component "${name}" in catalog ${document.catalogId}`);
    }
  }
  if (catalogId !== undefined) {
    if (!/^https?:\/\/\S+$/.test(catalogId)) {
      throw new Error("subsetCatalogDocument requires a valid http(s) catalogId URI");
    }
    if (catalogId.startsWith(BUILT_IN_A2UI_PREFIX)) {
      throw new Error(
        `subsetCatalogDocument cannot reuse the built-in catalog namespace "${BUILT_IN_A2UI_PREFIX}"`,
      );
    }
  }

  const selected = new Set(requested);
  const cloned = structuredClone(document) as unknown as {
    $id: string;
    catalogId: string;
    instructions?: string;
    components: Record<string, unknown>;
    "x-xds-subset"?: {
      baseCatalogId: string;
      components: string[];
    };
  };
  const keptNames: string[] = [];
  const filteredComponents: Record<string, unknown> = {};
  for (const [name, schema] of Object.entries(cloned.components)) {
    if (selected.has(name)) {
      filteredComponents[name] = schema;
      keptNames.push(name);
    }
  }
  cloned.components = filteredComponents;
  if (typeof cloned.instructions === "string") {
    cloned.instructions = filterAccessibilityInstructions(cloned.instructions, selected);
  }
  cloned["x-xds-subset"] = {
    baseCatalogId: document.catalogId,
    components: keptNames,
  };
  if (catalogId !== undefined) {
    cloned.$id = catalogId;
    cloned.catalogId = catalogId;
  }
  return cloned as unknown as CatalogDocument;
}

/**
 * Builds a narrowed A2UI catalog + React renderer binding containing only `components`, reducing
 * agent prompt size while keeping schema validation and React implementations in sync.
 */
export function subsetXdsCatalog(options: SubsetXdsCatalogOptions): ExtendedXdsCatalog {
  const sourceDocument = options.base?.document ?? CORE_CATALOG;
  const sourceCatalog = options.base?.catalog ?? xdsCatalog;
  const document = subsetCatalogDocument(sourceDocument, options.components, options.catalogId);
  const selected = new Set(Object.keys(document.components));
  const loaded: CatalogApi = Catalog.fromJson(document);
  const entries = [...sourceCatalog.components.values()].filter((entry) =>
    selected.has(entry.name),
  );
  return {
    catalog: loaded.withEntries(entries, []),
    document,
    catalogId: document.catalogId,
  };
}
