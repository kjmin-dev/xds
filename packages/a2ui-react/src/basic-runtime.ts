// Runtime-only `xdsBasicCatalog` used by the single-file `mcp-app.html` bundle: constructs the
// basic catalog directly from xds's React replacements and the five kept A2UI web components
// without importing `basicCatalog`, so the thirteen replaced Lit web components tree-shake out.

import type { ReactCatalogComponent } from "@a2ui/react";
import { Catalog } from "@a2ui/web_core";
import {
  A2uiAudioPlayer,
  A2uiColumn,
  A2uiList,
  A2uiRow,
  A2uiVideo,
  BASIC_FUNCTIONS,
  BasicCatalogThemeSchema,
} from "@a2ui/web_core/catalogs/basic/v1";
import { BASIC_REPLACED } from "./basic.tsx";

const KEPT = [A2uiVideo, A2uiAudioPlayer, A2uiRow, A2uiColumn, A2uiList];

export const BASIC_KEPT = KEPT.map((entry) => entry.name);

export const xdsBasicCatalog = new Catalog<ReactCatalogComponent>(
  "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json",
  "1.0",
  [...Object.values(BASIC_REPLACED), ...KEPT],
  BASIC_FUNCTIONS,
  { themeSchema: BasicCatalogThemeSchema },
);
