// MCP Apps (`text/html;profile=mcp-app`) host bridge for xds A2UI surfaces.
//
// An MCP host embeds an HTML resource in an iframe and speaks JSON-RPC 2.0 over `postMessage`:
// - Host -> App: `ui/notifications/tool-result` (carrying A2UI messages in `params.a2uiMessages`,
//   `params.structuredContent.a2uiMessages`, or `params.content`), `a2ui/messages`, and
//   `ui/notifications/host-context-changed` (theme, contrast, density, dir).
// - App -> Host: `ui/notifications/initialized` on mount, and `ui/message` when a surface emits
//   an A2UI user action.

import type { ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, MessageProcessor } from "@a2ui/web_core";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  type ExtendedXdsCatalog,
  subsetXdsCatalog,
  xdsBasicCatalog,
  xdsCatalog,
  xdsPointerCatalog,
} from "./index.ts";
import { Surfaces } from "./preview.tsx";

type ProcessableMessages = Parameters<MessageProcessor["processMessages"]>[0];
export type A2uiMessage = Extract<ProcessableMessages, readonly unknown[]>[number];

export type McpAppThemeContext = {
  theme?: "light" | "dark";
  contrast?: "standard" | "more";
  density?: "comfortable" | "compact";
  dir?: "ltr" | "rtl";
};

/** Transport adapter for MCP Apps JSON-RPC messages (defaults to iframe `window.parent`). */
export type McpAppTransport = {
  postMessage: (message: unknown) => void;
  subscribe: (listener: (message: unknown) => void) => () => void;
};

export type XdsMcpAppProps = {
  /** Optional A2UI messages to replay immediately on mount. */
  initialMessages?: readonly A2uiMessage[];
  /** Optional subset of core catalog component names to register. */
  only?: readonly string[];
  /** Optional application-owned catalog ID used when `only` narrows the catalog. */
  catalogId?: string;
  /** Optional extended core catalog (from `extendXdsCatalog`) to use or subset. */
  baseCatalog?: ExtendedXdsCatalog;
  /** Optional custom transport (useful for tests or non-iframe hosts). */
  transport?: McpAppTransport;
  /** Target origin used by the default `window.parent.postMessage` transport (defaults to `"*"`). */
  targetOrigin?: string;
  /** Optional initial host theme/contrast/density/direction context. */
  initialContext?: McpAppThemeContext;
  /** Optional callback invoked alongside `ui/message` whenever a surface dispatches an action. */
  onAction?: ActionListener;
};

export type MountedMcpApp = {
  unmount: () => void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isA2uiMessage(value: unknown): value is A2uiMessage {
  if (!isRecord(value)) return false;
  return (
    "createSurface" in value ||
    "updateComponents" in value ||
    "updateDataModel" in value ||
    "deleteSurface" in value
  );
}

function parseA2uiArray(value: unknown): A2uiMessage[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isA2uiMessage);
}

/**
 * Extracts A2UI messages from an MCP Apps JSON-RPC payload (`ui/notifications/tool-result`,
 * `a2ui/messages`, `{ a2uiMessages }`, or a direct array of A2UI messages).
 */
export function extractA2uiMessages(payload: unknown): A2uiMessage[] {
  if (Array.isArray(payload)) return parseA2uiArray(payload);
  if (!isRecord(payload)) return [];

  if (Array.isArray(payload.a2uiMessages)) {
    return parseA2uiArray(payload.a2uiMessages);
  }
  if (Array.isArray(payload.messages)) {
    return parseA2uiArray(payload.messages);
  }

  const params = isRecord(payload.params) ? payload.params : undefined;
  if (!params) return [];

  if (Array.isArray(params.a2uiMessages)) {
    return parseA2uiArray(params.a2uiMessages);
  }
  if (Array.isArray(params.messages)) {
    return parseA2uiArray(params.messages);
  }
  const structured = isRecord(params.structuredContent) ? params.structuredContent : undefined;
  if (structured && Array.isArray(structured.a2uiMessages)) {
    return parseA2uiArray(structured.a2uiMessages);
  }
  if (Array.isArray(params.content)) {
    const collected: A2uiMessage[] = [];
    for (const item of params.content) {
      if (!isRecord(item) || typeof item.text !== "string") continue;
      try {
        const parsed: unknown = JSON.parse(item.text);
        collected.push(...extractA2uiMessages(parsed));
      } catch {
        // Non-JSON text content blocks are ignored.
      }
    }
    return collected;
  }
  return [];
}

/**
 * Extracts theme, contrast, density, and text direction updates from an MCP host
 * `ui/notifications/host-context-changed` notification (or plain context object).
 */
export function extractHostContext(payload: unknown): McpAppThemeContext | null {
  if (!isRecord(payload)) return null;
  const source =
    payload.method === "ui/notifications/host-context-changed" && isRecord(payload.params)
      ? payload.params
      : payload;

  const context: McpAppThemeContext = {};
  if (source.theme === "light" || source.theme === "dark") {
    context.theme = source.theme;
  }
  if (source.contrast === "standard" || source.contrast === "more") {
    context.contrast = source.contrast;
  }
  if (source.density === "comfortable" || source.density === "compact") {
    context.density = source.density;
  }
  if (source.dir === "ltr" || source.dir === "rtl") {
    context.dir = source.dir;
  }
  return Object.keys(context).length > 0 ? context : null;
}

function createWindowTransport(targetOrigin: string): McpAppTransport {
  return {
    postMessage(message) {
      if (typeof window !== "undefined" && window.parent && window.parent !== window) {
        window.parent.postMessage(message, targetOrigin);
      }
    },
    subscribe(listener) {
      if (typeof window === "undefined") return () => {};
      const onMessage = (event: MessageEvent) => {
        listener(event.data);
      };
      window.addEventListener("message", onMessage);
      return () => window.removeEventListener("message", onMessage);
    },
  };
}

/**
 * Renders A2UI surfaces inside an MCP Apps host iframe, syncing host theme/contrast/density
 * context and forwarding user actions over JSON-RPC `postMessage`.
 */
export function XdsMcpApp({
  initialMessages,
  only,
  catalogId,
  baseCatalog,
  transport,
  targetOrigin = "*",
  initialContext,
  onAction,
}: XdsMcpAppProps) {
  const [context, setContext] = useState<McpAppThemeContext>(() => initialContext ?? {});
  const [resolvedTransport] = useState<McpAppTransport>(
    () => transport ?? createWindowTransport(targetOrigin),
  );

  const [processor] = useState(() => {
    const core =
      only && only.length > 0
        ? subsetXdsCatalog({
            components: only,
            catalogId,
            base: baseCatalog,
          }).catalog
        : (baseCatalog?.catalog ?? xdsCatalog);

    const handleAction: ActionListener = (action) => {
      resolvedTransport.postMessage({
        jsonrpc: "2.0",
        method: "ui/message",
        params: {
          role: "user",
          content: [
            {
              type: "text",
              text: JSON.stringify({ a2uiAction: action }),
            },
          ],
          a2uiAction: action,
        },
      });
      return onAction?.(action);
    };

    const instance = new MessageProcessor<ReactCatalogComponent>(
      [xdsBasicCatalog, core, xdsPointerCatalog],
      handleAction,
    );
    if (initialMessages && initialMessages.length > 0) {
      instance.processMessages([...initialMessages]);
    }
    return instance;
  });

  useEffect(() => {
    const unsubscribe = resolvedTransport.subscribe((payload) => {
      const nextContext = extractHostContext(payload);
      if (nextContext) {
        setContext((prev) => ({ ...prev, ...nextContext }));
      }
      const messages = extractA2uiMessages(payload);
      if (messages.length > 0) {
        processor.processMessages(messages);
      }
    });

    resolvedTransport.postMessage({
      jsonrpc: "2.0",
      method: "ui/notifications/initialized",
      params: {},
    });

    return unsubscribe;
  }, [processor, resolvedTransport]);

  return (
    <div
      className="acme-mcp-app"
      data-theme={context.theme}
      data-contrast={context.contrast}
      data-density={context.density}
      dir={context.dir}
    >
      <Surfaces processor={processor} />
    </div>
  );
}

function readInitialMessagesFromDocument(): A2uiMessage[] {
  if (typeof document === "undefined") return [];
  const node = document.getElementById("xds-a2ui-initial");
  if (!node?.textContent) return [];
  try {
    const parsed: unknown = JSON.parse(node.textContent);
    return extractA2uiMessages(parsed);
  } catch {
    return [];
  }
}

/**
 * Mounts `<XdsMcpApp />` into `container`, automatically reading any inline `#xds-a2ui-initial`
 * JSON script tag when `options.initialMessages` is not provided.
 */
export function mountXdsMcpApp(container: Element, options: XdsMcpAppProps = {}): MountedMcpApp {
  const initialMessages = options.initialMessages ?? readInitialMessagesFromDocument();
  const root = createRoot(container);
  root.render(<XdsMcpApp {...options} initialMessages={initialMessages} />);
  return {
    unmount() {
      root.unmount();
    },
  };
}
