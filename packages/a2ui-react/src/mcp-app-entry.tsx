// The whole of the MCP App that @xds/a2ui-react ships as one page (`mcp-app.html`): the app
// mounted on the page's element, with the options and the first messages the page embeds.
// npm/web/build.ts bundles it, with the stylesheets, into that page.

import { mountXdsMcpApp } from "./mcp-app.tsx";

const container = document.getElementById("xds-mcp-app");
if (container) mountXdsMcpApp(container);
