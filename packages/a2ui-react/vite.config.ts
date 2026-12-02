// The development page: every case of src/cases.ts drawn through A2UI's renderer with the xds
// catalogs, one at a time (`?case=<name>`, `?theme=light|dark`). The A2UI consumer check
// (npm/web/a2ui-consumer.ts) compares an app that installs the published packages with it.

import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // From this file, not the working directory, so that the consumer check can start it too.
  root: fileURLToPath(new URL("dev", import.meta.url)),
  plugins: [react(), tailwindcss()],
  server: { port: 5180, strictPort: true },
});
