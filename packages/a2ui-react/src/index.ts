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
import { type ButtonVariantStyle, type CustomButtonVariant, isCustomButtonVariant } from "@acme/ui";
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

export type ExtendXdsCatalogOptions = {
  /** Application-owned URI for the extended catalog. Must not reuse the built-in xds URI prefix. */
  catalogId: string;
  /** Optional project extension identifier recorded in catalog metadata. */
  extensionId?: string;
  /** Project-defined Button/IconButton variants to expose to A2UI agents. */
  variants: readonly CustomButtonVariant[];
};

export type ExtendedXdsCatalog = {
  readonly catalog: ReturnType<typeof catalog>;
  readonly document: CatalogDocument;
  readonly catalogId: string;
};

/**
 * Builds an opt-in extended A2UI catalog under an application-owned `catalogId`, exposing
 * registered project Button/IconButton variants to A2UI schema validation and React rendering
 * without mutating `xdsCatalog` or `XDS_CATALOG_ID`.
 */
export function extendXdsCatalog(options: ExtendXdsCatalogOptions): ExtendedXdsCatalog {
  const { catalogId, extensionId, variants } = options;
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

  const extraNames = [...byName.keys()];
  const extraDocs = [...byName.values()]
    .filter((variant) => variant.description)
    .map((variant) => `\`${variant.name}\`: ${variant.description}`)
    .join(" ");

  const cloned = structuredClone(CORE_CATALOG) as unknown as {
    $id: string;
    catalogId: string;
    components: Record<
      string,
      {
        allOf?: Array<{
          properties?: Record<string, { enum?: string[]; description?: string }>;
        }>;
      }
    >;
    "x-xds-extension"?: unknown;
  };
  cloned.$id = catalogId;
  cloned.catalogId = catalogId;
  for (const componentName of ["Button", "IconButton"] as const) {
    const schema = cloned.components[componentName];
    if (!schema?.allOf) continue;
    for (const part of schema.allOf) {
      const prop = part.properties?.variant;
      if (prop?.enum) {
        prop.enum = [...prop.enum, ...extraNames];
        if (extraDocs) {
          prop.description = prop.description
            ? `${prop.description} Project variants: ${extraDocs}`
            : `Project variants: ${extraDocs}`;
        }
      }
    }
  }
  cloned["x-xds-extension"] = {
    baseCatalogId: CORE_CATALOG.catalogId,
    ...(extensionId ? { extensionId } : {}),
    variants: {
      Button: extraNames,
      IconButton: extraNames,
    },
  };

  const resolveVariant = (name: string | undefined): ButtonVariantStyle | undefined => {
    if (name === undefined) return undefined;
    return byName.get(name) ?? (name as ButtonVariantStyle);
  };

  const document = cloned as unknown as CatalogDocument;
  return {
    catalog: catalog(document, createCoreViews(resolveVariant)),
    document,
    catalogId,
  };
}
