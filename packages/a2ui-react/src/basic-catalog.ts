// A2UI's basic catalog with xds drawing every component it has a counterpart for, preserving
// the catalog's full document metadata for library consumers (`xdsRendererCapabilities`).

import type { ReactCatalogComponent } from "@a2ui/react";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import { BASIC_REPLACED } from "./basic.tsx";

/** The names of the basic catalog's components that xds leaves to A2UI. */
export const BASIC_KEPT = [...basicCatalog.components.keys()].filter(
  (name) => !(name in BASIC_REPLACED),
);

/**
 * A2UI's basic catalog, with xds drawing every component it has a counterpart for. Register it
 * in place of `basicCatalog`, never beside it: both have the basic catalog's ID.
 */
export const xdsBasicCatalog = basicCatalog.withEntries<ReactCatalogComponent>(
  [...basicCatalog.components.values()].map((entry) => BASIC_REPLACED[entry.name] ?? entry),
  [...basicCatalog.functions.values()],
);
