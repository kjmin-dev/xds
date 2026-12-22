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

import type { ReactCatalogComponent } from "@a2ui/react";
import {
  type CapabilitiesOptions,
  Catalog,
  type CatalogApi,
  type MessageProcessor,
  type RendererCapabilities,
} from "@a2ui/web_core";
import {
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
} from "@acme/ui";
import {
  CONTRACT_OPTIONS,
  CORE_CATALOG,
  type CatalogDocument,
  POINTER_CATALOG,
  TOUCH_CATALOG,
} from "./generated/catalogs.ts";
import { BUILT_IN, implementations, type Resolvers, type SomeViews } from "./views/helpers.tsx";
import { CORE_VIEWS, POINTER_VIEWS } from "./views/index.ts";

/**
 * The document each catalog built here was built from. The renderer writes a catalog's document
 * back from its entries (`toJson`), and an entry that has a view is no longer the one the
 * document was loaded into: it is written from its schema, without the component's description
 * and with its references resolved. What an agent is given is the document itself.
 */
const DOCUMENTS = new WeakMap<object, CatalogDocument>();

/**
 * A catalog document's components, each drawn by its view, under the document's ID, version and
 * instructions, and checked against the document's own definitions.
 */
function catalog(document: CatalogDocument, views: SomeViews, resolve: Resolvers = BUILT_IN) {
  const loaded: CatalogApi = Catalog.fromJson(document);
  const drawn = loaded.withEntries(implementations(loaded.components, views, resolve), []);
  DOCUMENTS.set(drawn, document);
  return drawn;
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

/**
 * What an app tells its agent it can draw: the renderer's capabilities
 * (`processor.getRendererCapabilities(options)`), with each xds catalog sent inline as the
 * document an agent is prompted with, not as the renderer writes it back from the components
 * registered under it, which leaves out their descriptions.
 *
 * With `includeInlineCatalogs`, the agent gets the catalogs of the package the app installed, so
 * its messages never name a component that a newer document has and the app has not; and it gets
 * an extended or a narrowed catalog, whose ID is the app's own and is served nowhere.
 */
export function xdsRendererCapabilities(
  processor: MessageProcessor<ReactCatalogComponent>,
  options: CapabilitiesOptions,
): RendererCapabilities {
  const capabilities = processor.getRendererCapabilities(options);
  const documents = new Map<string, CatalogDocument>();
  for (const registered of processor.catalogs) {
    const document = DOCUMENTS.get(registered);
    if (document) documents.set(registered.id, document);
  }
  for (const version of Object.values(capabilities) as { inlineCatalogs?: unknown[] }[]) {
    version.inlineCatalogs = version.inlineCatalogs?.map((inline) => {
      const id = (inline as { catalogId?: unknown }).catalogId;
      // A copy: the documents are the package's own, and the capabilities are the caller's.
      const document = typeof id === "string" ? documents.get(id) : undefined;
      return document ? structuredClone(document) : inline;
    });
  }
  return capabilities;
}

export { BASIC_DRAWN, BASIC_ICONS } from "./basic.tsx";
export { BASIC_KEPT, xdsBasicCatalog } from "./basic-catalog.ts";
export type { CatalogDocument, ResolvedProps } from "./generated/catalogs.ts";

const BUILT_IN_A2UI_PREFIX = "https://xds.studiocyf.app/a2ui/";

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

type ComponentSchema = { properties?: SchemaPart["properties"]; allOf?: SchemaPart[] };

function appendEnumValues(
  schema: ComponentSchema | undefined,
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
 * What draws an extended catalog: its views, and what its project's names resolve to. A
 * sub-catalog of it is drawn by the same, which the catalog itself does not give back.
 */
const DRAWN = new WeakMap<ExtendedXdsCatalog, { views: SomeViews; resolve: Resolvers }>();

/** What a project gives for one of its own values: its name, and what to tell an agent of it. */
type Descriptor = { name: string; description?: string };

/**
 * One option a project may add values to: the components that take it, what tells one of its
 * descriptors from anything else, and the resolver a view reads its names through. A component
 * that gains project values gets a line here, and nothing else in this file changes.
 */
type Extension = {
  resolver: keyof Resolvers;
  /** The components whose option the values extend. The first one's values are the built-in ones. */
  components: readonly (keyof typeof CONTRACT_OPTIONS)[];
  option: "variant" | "tone";
  /** The descriptor's type, as an error names it. */
  descriptor: string;
  is: (value: unknown) => value is Descriptor;
};

const BUTTON_VARIANTS: Extension = {
  resolver: "buttonVariant",
  components: ["Button", "IconButton"],
  option: "variant",
  descriptor: "CustomButtonVariant",
  is: isCustomButtonVariant,
};
const BADGE_TONES: Extension = {
  resolver: "badgeTone",
  components: ["Badge"],
  option: "tone",
  descriptor: "CustomBadgeTone",
  is: isCustomBadgeTone,
};
const BANNER_TONES: Extension = {
  resolver: "bannerTone",
  components: ["Banner"],
  option: "tone",
  descriptor: "CustomBannerTone",
  is: isCustomBannerTone,
};
const TEXT_VARIANTS: Extension = {
  resolver: "textVariant",
  components: ["Text"],
  option: "variant",
  descriptor: "CustomTextVariant",
  is: isCustomTextVariant,
};
const CARD_VARIANTS: Extension = {
  resolver: "cardVariant",
  components: ["Card"],
  option: "variant",
  descriptor: "CustomCardVariant",
  is: isCustomCardVariant,
};
const CHIP_VARIANTS: Extension = {
  resolver: "chipVariant",
  components: ["Chip"],
  option: "variant",
  descriptor: "CustomChipVariant",
  is: isCustomChipVariant,
};
const TOOLTIP_VARIANTS: Extension = {
  resolver: "tooltipVariant",
  components: ["Tooltip"],
  option: "variant",
  descriptor: "CustomTooltipVariant",
  is: isCustomTooltipVariant,
};

/** The values the contract gives a component's option, which a project's own may not reuse. */
function builtIn(component: keyof typeof CONTRACT_OPTIONS, option: string): readonly string[] {
  return (CONTRACT_OPTIONS[component] as Record<string, readonly string[]>)[option] ?? [];
}

/**
 * A catalog document under an application's own ID, with the project's values added to the
 * options they extend, and the catalog that draws it: each added name resolves to its descriptor.
 */
function extend(
  caller: string,
  base: CatalogDocument,
  views: SomeViews,
  { catalogId, extensionId }: { catalogId: string; extensionId?: string },
  given: readonly (readonly [Extension, readonly unknown[]])[],
): ExtendedXdsCatalog {
  if (!catalogId || !/^https?:\/\/\S+$/.test(catalogId)) {
    throw new Error(`${caller} requires a valid http(s) catalogId URI`);
  }
  if (catalogId.startsWith(BUILT_IN_A2UI_PREFIX)) {
    throw new Error(
      `${caller} cannot reuse the built-in catalog namespace "${BUILT_IN_A2UI_PREFIX}"`,
    );
  }

  const cloned = structuredClone(base) as unknown as {
    $id: string;
    catalogId: string;
    components: Record<string, ComponentSchema>;
    "x-xds-extension"?: unknown;
  };
  cloned.$id = catalogId;
  cloned.catalogId = catalogId;

  // A resolver of an extended catalog takes the names its document adds, which the generated
  // types of the built-in catalogs do not have.
  const resolve: Partial<Record<keyof Resolvers, (name: string | undefined) => unknown>> = {};
  const added: Record<string, string[]> = {};
  for (const [extension, descriptors] of given) {
    const [owner] = extension.components;
    if (owner === undefined) continue;
    // "Button variant", "Badge tone": how an error names the option.
    const what = `${owner} ${extension.option}`;
    const taken = new Set(builtIn(owner, extension.option));
    const byName = new Map<string, Descriptor>();
    for (const descriptor of descriptors) {
      if (!extension.is(descriptor)) {
        throw new Error(`${caller} received an invalid ${extension.descriptor} descriptor`);
      }
      if (taken.has(descriptor.name)) {
        throw new Error(`custom ${what} "${descriptor.name}" collides with a built-in ${what}`);
      }
      if (byName.has(descriptor.name)) {
        throw new Error(`duplicate custom ${what} "${descriptor.name}" in ${caller}`);
      }
      byName.set(descriptor.name, descriptor);
    }
    const names = [...byName.keys()];
    const docs = [...byName.values()]
      .filter((descriptor) => descriptor.description)
      .map((descriptor) => `\`${descriptor.name}\`: ${descriptor.description}`)
      .join(" ");
    for (const component of extension.components) {
      appendEnumValues(
        cloned.components[component],
        extension.option,
        names,
        docs,
        `Project ${extension.option}s`,
      );
      if (names.length > 0) added[component] = names;
    }
    resolve[extension.resolver] = (name) =>
      name === undefined ? undefined : (byName.get(name) ?? name);
  }
  cloned["x-xds-extension"] = {
    baseCatalogId: base.catalogId,
    ...(extensionId ? { extensionId } : {}),
    variants: added,
  };

  const document = cloned as unknown as CatalogDocument;
  const resolvers = { ...BUILT_IN, ...resolve } as Resolvers;
  const extended = { catalog: catalog(document, views, resolvers), document, catalogId };
  DRAWN.set(extended, { views, resolve: resolvers });
  return extended;
}

/**
 * Builds an opt-in extended A2UI catalog under an application-owned `catalogId`, exposing
 * registered project Button/IconButton, Text, Card and Chip variants and Badge and Banner tones
 * to A2UI schema validation and React rendering without mutating `xdsCatalog` or
 * `XDS_CATALOG_ID`.
 */
export function extendXdsCatalog(options: ExtendXdsCatalogOptions): ExtendedXdsCatalog {
  // In the order the catalog's metadata lists them.
  return extend("extendXdsCatalog", CORE_CATALOG, CORE_VIEWS, options, [
    [BUTTON_VARIANTS, options.variants ?? []],
    [BADGE_TONES, options.badgeTones ?? []],
    [BANNER_TONES, options.bannerTones ?? []],
    [TEXT_VARIANTS, options.textVariants ?? []],
    [CARD_VARIANTS, options.cardVariants ?? []],
    [CHIP_VARIANTS, options.chipVariants ?? []],
  ]);
}

/**
 * Builds an opt-in extended pointer A2UI catalog under an application-owned `catalogId`, exposing
 * registered project Tooltip variants without mutating `xdsPointerCatalog`.
 */
export function extendXdsPointerCatalog(
  options: ExtendXdsPointerCatalogOptions,
): ExtendedXdsCatalog {
  return extend("extendXdsPointerCatalog", POINTER_CATALOG, POINTER_VIEWS, options, [
    [TOOLTIP_VARIANTS, options.tooltipVariants ?? []],
  ]);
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

/** The local definitions (`#/$defs/<name>`) that a part of a catalog document refers to. */
function localReferences(value: unknown, found: Set<string>) {
  if (Array.isArray(value)) {
    for (const item of value) localReferences(item, found);
  } else if (typeof value === "object" && value !== null) {
    for (const [key, inner] of Object.entries(value)) {
      if (key === "$ref" && typeof inner === "string" && inner.startsWith("#/$defs/")) {
        found.add(inner.slice("#/$defs/".length));
      } else {
        localReferences(inner, found);
      }
    }
  }
}

/**
 * A narrowed catalog's definitions: the union of its components, which A2UI's definition of a
 * catalog asks for, names the components it kept and no others, and a definition only the
 * components left out referred to (the names of the icons, a tree's nodes) is left out with
 * them, so the catalog is no larger in a prompt than what it describes.
 */
function prunedDefinitions(
  definitions: Record<string, unknown> | undefined,
  components: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!definitions) return definitions;
  const used = new Set<string>();
  localReferences(components, used);
  // A definition may refer to another: a tree's node names an icon.
  for (const name of used) localReferences(definitions[name], used);
  const kept: Record<string, unknown> = {};
  for (const [name, definition] of Object.entries(definitions)) {
    if (name === "anyComponent") {
      kept[name] = {
        ...(definition as object),
        oneOf: Object.keys(components).map((component) => ({
          $ref: `#/components/${component}`,
        })),
      };
    } else if (name === "anyFunction" || used.has(name)) {
      kept[name] = definition;
    }
  }
  return kept;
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
    $defs?: Record<string, unknown>;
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
  cloned.$defs = prunedDefinitions(cloned.$defs, filteredComponents);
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
  const source: { views: SomeViews; resolve: Resolvers } = (options.base &&
    DRAWN.get(options.base)) ?? { views: CORE_VIEWS, resolve: BUILT_IN };
  const document = subsetCatalogDocument(sourceDocument, options.components, options.catalogId);
  // The views are registered under the narrowed document's own definitions, as every catalog's
  // are. Entries taken from the base catalog would carry its definitions instead, and the
  // document the renderer reports to an agent would be written from those, without the
  // components' descriptions.
  const views: SomeViews = Object.fromEntries(
    Object.entries(source.views).filter(([name]) => name in document.components),
  );
  return {
    catalog: catalog(document, views, source.resolve),
    document,
    catalogId: document.catalogId,
  };
}
