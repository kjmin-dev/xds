import { A2uiSurface } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";
import "@acme/ui/styles.css";
import "../src/styles.css";
import { page } from "vitest/browser";
import {
  CATALOG_DOCUMENTS,
  subsetCatalogDocument,
  subsetXdsCatalog,
  XDS_CATALOG_ID,
} from "../src/index.ts";
import {
  type A2uiMessage,
  extractA2uiMessages,
  extractHostContext,
  type McpAppTransport,
  mountXdsMcpApp,
  XdsMcpApp,
} from "../src/mcp-app.tsx";

let root: Root | undefined;
afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
});

function createMockTransport() {
  const posted: unknown[] = [];
  const listeners = new Set<(message: unknown) => void>();
  const transport: McpAppTransport = {
    postMessage(message) {
      posted.push(message);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return {
    transport,
    posted,
    emit(message: unknown) {
      for (const listener of listeners) {
        listener(message);
      }
    },
  };
}

function sampleMessages(catalogId: string): A2uiMessage[] {
  return [
    {
      version: "1.0",
      createSurface: {
        surfaceId: "mcp-card",
        catalogId,
      },
    },
    {
      version: "1.0",
      updateComponents: {
        surfaceId: "mcp-card",
        components: [
          {
            id: "root",
            component: "Card",
            children: ["title", "action"],
          },
          {
            id: "title",
            component: "Text",
            text: "Deployment ready",
            variant: "heading",
          },
          {
            id: "action",
            component: "Button",
            label: "Approve",
            variant: "primary",
            onPress: {
              event: {
                name: "approve_deploy",
                context: { env: "prod" },
              },
            },
          },
        ],
      },
    },
  ] as unknown as A2uiMessage[];
}

describe("subsetXdsCatalog", () => {
  test("narrows components and accessibility instructions while validating inputs", () => {
    expect(() => subsetCatalogDocument(CATALOG_DOCUMENTS.core, [])).toThrow(
      /at least one component/,
    );
    expect(() => subsetCatalogDocument(CATALOG_DOCUMENTS.core, ["NotARealWidget"])).toThrow(
      /unknown component/,
    );
    expect(() => subsetCatalogDocument(CATALOG_DOCUMENTS.core, ["Button"], XDS_CATALOG_ID)).toThrow(
      /built-in catalog namespace/,
    );

    const subset = subsetXdsCatalog({
      components: ["Card", "Text", "Button"],
      catalogId: "https://app.example.com/a2ui/v1/approval.json",
    });

    expect(subset.catalogId).toBe("https://app.example.com/a2ui/v1/approval.json");
    expect(Object.keys(subset.document.components).sort()).toEqual(["Button", "Card", "Text"]);
    expect(Object.keys(CATALOG_DOCUMENTS.core.components).length).toBeGreaterThan(10);

    const instructions = subset.document.instructions ?? "";
    expect(instructions).not.toContain("- Slider:");
    expect((subset.document as Record<string, unknown>)["x-xds-subset"]).toEqual({
      baseCatalogId: XDS_CATALOG_ID,
      components: Object.keys(subset.document.components),
    });

    const processor = new MessageProcessor([subset.catalog]);
    processor.processMessages(sampleMessages(subset.catalogId));
    const surface = processor.model.surfacesMap.get("mcp-card");
    expect(surface).toBeDefined();

    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    flushSync(() => {
      root?.render(surface ? <A2uiSurface surface={surface} /> : null);
    });
    expect(host.textContent).toContain("Deployment ready");
    expect(host.textContent).toContain("Approve");
  });
});

describe("XdsMcpApp", () => {
  test("extracts A2UI messages and host context from MCP JSON-RPC notifications", () => {
    const messages = sampleMessages(XDS_CATALOG_ID);
    expect(
      extractA2uiMessages({
        jsonrpc: "2.0",
        method: "ui/notifications/tool-result",
        params: { structuredContent: { a2uiMessages: messages } },
      }),
    ).toHaveLength(2);

    expect(
      extractA2uiMessages({
        jsonrpc: "2.0",
        method: "ui/notifications/tool-result",
        params: {
          content: [{ type: "text", text: JSON.stringify({ a2uiMessages: messages }) }],
        },
      }),
    ).toHaveLength(2);

    expect(
      extractHostContext({
        jsonrpc: "2.0",
        method: "ui/notifications/host-context-changed",
        params: { theme: "dark", contrast: "more", density: "compact", dir: "rtl" },
      }),
    ).toEqual({ theme: "dark", contrast: "more", density: "compact", dir: "rtl" });
  });

  test("renders streamed tool-result surfaces, syncs host context, and forwards actions", async () => {
    const mock = createMockTransport();
    const onAction = vi.fn();
    const catalogId = "https://app.example.com/a2ui/v1/mcp-host.json";

    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    flushSync(() => {
      root?.render(
        <XdsMcpApp
          only={["Card", "Text", "Button"]}
          catalogId={catalogId}
          transport={mock.transport}
          onAction={onAction}
        />,
      );
    });

    expect(mock.posted).toContainEqual({
      jsonrpc: "2.0",
      method: "ui/notifications/initialized",
      params: {},
    });

    flushSync(() => {
      mock.emit({
        jsonrpc: "2.0",
        method: "ui/notifications/host-context-changed",
        params: { theme: "dark", contrast: "more", density: "compact", dir: "rtl" },
      });
      mock.emit({
        jsonrpc: "2.0",
        method: "ui/notifications/tool-result",
        params: { structuredContent: { a2uiMessages: sampleMessages(catalogId) } },
      });
    });

    const wrapper = host.querySelector(".acme-mcp-app");
    expect(wrapper?.getAttribute("data-theme")).toBe("dark");
    expect(wrapper?.getAttribute("data-contrast")).toBe("more");
    expect(wrapper?.getAttribute("data-density")).toBe("compact");
    expect(wrapper?.getAttribute("dir")).toBe("rtl");

    await expect.element(page.getByText("Deployment ready")).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).click();

    expect(onAction).toHaveBeenCalledTimes(1);
    const uiMessage = mock.posted.find(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        (entry as { method?: string }).method === "ui/message",
    ) as { params?: { a2uiAction?: { name?: string } } } | undefined;
    expect(uiMessage?.params?.a2uiAction?.name).toBe("approve_deploy");
  });

  test("mountXdsMcpApp reads #xds-a2ui-initial and unmounts cleanly", async () => {
    const script = document.createElement("script");
    script.type = "application/json";
    script.id = "xds-a2ui-initial";
    script.textContent = JSON.stringify(sampleMessages(XDS_CATALOG_ID));
    document.body.appendChild(script);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const mock = createMockTransport();
    const mounted = mountXdsMcpApp(host, { transport: mock.transport });

    await expect.element(page.getByText("Deployment ready")).toBeVisible();
    mounted.unmount();
  });
});
