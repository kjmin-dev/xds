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
  CORE_CATALOG,
  type CatalogDocument,
  POINTER_CATALOG,
  type ResolvedProps,
  TOUCH_CATALOG,
} from "./generated/catalogs.ts";
import { CORE_VIEWS, implementations, POINTER_VIEWS, type Views } from "./implementations.tsx";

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
