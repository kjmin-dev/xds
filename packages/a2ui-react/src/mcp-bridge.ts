// What an MCP App says to the host that embeds it, and hears from it: JSON-RPC 2.0 over
// `postMessage`, as the MCP Apps specification of 2026-01-26 writes it (SEP-1865,
// `text/html;profile=mcp-app`). It draws nothing and imports no framework: mcp-app.tsx puts
// A2UI's surfaces on it.
//
//   View → Host   ui/initialize (request)              the handshake, answered with the host's
//                                                      capabilities and context
//                 ui/notifications/initialized         after that answer, and before anything else
//                 tools/call (request)                 a surface's action, as a call of a tool
//                 ui/message (request)                 or as a message in the conversation
//                 ui/notifications/size-changed        how much room the surfaces take
//                 notifications/message                a message an agent's stream was refused for
//   Host → View   ui/notifications/tool-result         the tool's result, with A2UI messages in it
//                 ui/notifications/host-context-changed
//                 ui/resource-teardown, ping (requests)
//
// The specification's types are those of `@modelcontextprotocol/ext-apps` (spec.types.ts). The
// package itself is not a dependency: it asks for zod 4 and the MCP SDK beside the app's own, and
// what a view needs of the protocol is this file. Its host, `AppBridge`, is what the package's
// consumer check runs this against.

/** The version of the MCP Apps specification this speaks. */
export const MCP_APPS_PROTOCOL_VERSION = "2026-01-26";

/** How a host carries A2UI messages in a tool's result: a resource of this type. */
export const A2UI_MIME_TYPES = ["application/a2ui+json", "application/json+a2ui"] as const;

/** Carries JSON-RPC messages to the host and back. The default is the window that embeds the app. */
export type McpAppTransport = {
  postMessage: (message: unknown) => void;
  subscribe: (listener: (message: unknown) => void) => () => void;
};

/**
 * What the host says of where the app is drawn (`McpUiHostContext`). `theme`, `locale`,
 * `platform`, `deviceCapabilities` and `safeAreaInsets` are the specification's. A host context
 * may carry keys of a host's own, and `contrast`, `density` and `dir` are xds's: a host that
 * knows the app is drawn with xds sets them, and no other host does.
 */
export type McpAppHostContext = {
  theme?: "light" | "dark";
  /** A BCP 47 tag: the language of the components' own labels, and the direction they are laid in. */
  locale?: string;
  platform?: "web" | "desktop" | "mobile";
  deviceCapabilities?: { touch?: boolean; hover?: boolean };
  safeAreaInsets?: { top: number; right: number; bottom: number; left: number };
  contrast?: "standard" | "more";
  density?: "comfortable" | "compact";
  dir?: "ltr" | "rtl";
};

/** @deprecated The name before the context had more than the theme: `McpAppHostContext`. */
export type McpAppThemeContext = McpAppHostContext;

/** What the host can do for the app (`McpUiHostCapabilities`), as far as the app asks. */
export type McpAppHostCapabilities = {
  /** The host passes `tools/call` on to the server. */
  serverTools?: object;
  /** The host takes `ui/message`. */
  message?: object;
  /** The host takes `notifications/message`. */
  logging?: object;
};

export type McpAppInitializeResult = {
  protocolVersion?: string;
  hostInfo?: { name?: string; version?: string };
  hostCapabilities?: McpAppHostCapabilities;
  hostContext?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const MESSAGE_KEYS = ["createSurface", "updateComponents", "updateDataModel", "deleteSurface"];

/** Whether a value is one of A2UI's messages that draw: a surface made, changed or deleted. */
export function isA2uiMessage(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && MESSAGE_KEYS.some((key) => key in value);
}

/** The messages in a parsed JSON value: a list of them, one alone, or a list under a key. */
function messagesIn(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.filter(isA2uiMessage);
  if (!isRecord(value)) return [];
  if (isA2uiMessage(value)) return [value];
  for (const key of ["a2uiMessages", "messages"]) {
    if (Array.isArray(value[key])) return (value[key] as unknown[]).filter(isA2uiMessage);
  }
  return [];
}

function parsed(text: unknown): Record<string, unknown>[] {
  if (typeof text !== "string") return [];
  try {
    return messagesIn(JSON.parse(text));
  } catch {
    // Text that is not JSON is for the person or the model, not for the renderer.
    return [];
  }
}

/**
 * The A2UI messages a host sent: in a tool's result (`ui/notifications/tool-result`, or the
 * answer to `tools/call`), in an `a2ui/messages` notification, or as they are.
 *
 * In a tool's result they are a resource of type `application/a2ui+json`, as A2UI's guide to MCP
 * Apps carries them. A result's `structuredContent.a2uiMessages`, and JSON in a text block, are
 * read too, for servers that wrote them so before the guide did.
 */
export function extractA2uiMessages(payload: unknown): Record<string, unknown>[] {
  const direct = messagesIn(payload);
  if (direct.length > 0 || !isRecord(payload)) return direct;
  // A notification's params, a response's result, or a tool's result itself.
  const result = isRecord(payload.params)
    ? payload.params
    : isRecord(payload.result)
      ? payload.result
      : payload;
  const inside = messagesIn(result);
  if (inside.length > 0) return inside;
  const structured = messagesIn(result.structuredContent);
  if (structured.length > 0) return structured;
  if (!Array.isArray(result.content)) return [];
  return result.content.flatMap((block: unknown) => {
    if (!isRecord(block)) return [];
    if (block.type === "resource" && isRecord(block.resource)) {
      const { mimeType, text } = block.resource;
      return (A2UI_MIME_TYPES as readonly unknown[]).includes(mimeType) ? parsed(text) : [];
    }
    return block.type === "text" ? parsed(block.text) : [];
  });
}

/**
 * What a host said of its context: the params of `ui/notifications/host-context-changed`, the
 * `hostContext` of its answer to `ui/initialize`, or a context as it is. Only what it said: a
 * change carries the keys that changed. Nothing, for a message that says nothing of it.
 */
export function extractHostContext(payload: unknown): McpAppHostContext | null {
  if (!isRecord(payload)) return null;
  const source =
    payload.method === "ui/notifications/host-context-changed" && isRecord(payload.params)
      ? payload.params
      : isRecord(payload.hostContext)
        ? payload.hostContext
        : payload;
  // Another message of the protocol is not a context that happens to have none of the keys.
  if (source === payload && ("method" in payload || "jsonrpc" in payload)) return null;

  const context: McpAppHostContext = {};
  if (source.theme === "light" || source.theme === "dark") context.theme = source.theme;
  if (typeof source.locale === "string" && source.locale) context.locale = source.locale;
  if (source.platform === "web" || source.platform === "desktop" || source.platform === "mobile")
    context.platform = source.platform;
  if (isRecord(source.deviceCapabilities)) {
    const { touch, hover } = source.deviceCapabilities;
    context.deviceCapabilities = {
      ...(typeof touch === "boolean" ? { touch } : {}),
      ...(typeof hover === "boolean" ? { hover } : {}),
    };
  }
  if (isRecord(source.safeAreaInsets)) {
    const { top, right, bottom, left } = source.safeAreaInsets;
    if ([top, right, bottom, left].every((inset) => typeof inset === "number"))
      context.safeAreaInsets = { top, right, bottom, left } as McpAppHostContext["safeAreaInsets"];
  }
  if (source.contrast === "standard" || source.contrast === "more")
    context.contrast = source.contrast;
  if (source.density === "comfortable" || source.density === "compact")
    context.density = source.density;
  if (source.dir === "ltr" || source.dir === "rtl") context.dir = source.dir;
  return Object.keys(context).length > 0 ? context : null;
}

/**
 * The window that embeds the app. Only what the parent posts is heard: any other frame of the
 * page could post to this one. The host's origin is not known to an app in a sandbox, so
 * `targetOrigin` is `*` unless the app is told its host.
 */
export function createWindowTransport(targetOrigin: string): McpAppTransport {
  return {
    postMessage(message) {
      if (typeof window !== "undefined" && window.parent !== window) {
        window.parent.postMessage(message, targetOrigin);
      }
    },
    subscribe(listener) {
      if (typeof window === "undefined") return () => {};
      const onMessage = (event: MessageEvent) => {
        if (event.source === window.parent) listener(event.data);
      };
      window.addEventListener("message", onMessage);
      return () => window.removeEventListener("message", onMessage);
    },
  };
}

/** An error a host answered a request with. */
export class McpAppRequestError extends Error {
  readonly code: number;
  constructor(method: string, code: number, message: string) {
    super(`${method}: ${message}`);
    this.name = "McpAppRequestError";
    this.code = code;
  }
}

type Pending = {
  method: string;
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
};

/** JSON-RPC's code for a method the receiver does not have. */
const METHOD_NOT_FOUND = -32601;

/**
 * The app's end of the conversation with its host: requests that wait for their answer,
 * notifications, and the host's own requests, each answered.
 */
export class McpAppBridge {
  private readonly transport: McpAppTransport;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private readonly unsubscribe: () => void;

  /**
   * @param onNotification What the host tells the app, by method.
   * @param onRequest What the host asks of the app. Its result is the answer; `undefined` is a
   *     method the app does not have.
   */
  constructor(
    transport: McpAppTransport,
    onNotification: (method: string, message: Record<string, unknown>) => void,
    onRequest: (method: string, params: unknown) => object | undefined,
  ) {
    this.transport = transport;
    this.unsubscribe = transport.subscribe((message) => {
      if (!isRecord(message)) return;
      const { id, method } = message;
      if (typeof method === "string") {
        if (id === undefined || id === null) {
          onNotification(method, message);
          return;
        }
        const result = onRequest(method, message.params);
        this.transport.postMessage(
          result === undefined
            ? {
                jsonrpc: "2.0",
                id,
                error: { code: METHOD_NOT_FOUND, message: `No method ${method}` },
              }
            : { jsonrpc: "2.0", id, result },
        );
        return;
      }
      if (typeof id !== "number") return;
      const waiting = this.pending.get(id);
      if (!waiting) return;
      this.pending.delete(id);
      if (isRecord(message.error)) {
        const { code, message: text } = message.error;
        waiting.reject(
          new McpAppRequestError(
            waiting.method,
            typeof code === "number" ? code : 0,
            typeof text === "string" ? text : "The host answered with an error",
          ),
        );
      } else {
        waiting.resolve(message.result);
      }
    });
  }

  /** Asks the host, and waits for its answer. */
  request(method: string, params: object): Promise<unknown> {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { method, resolve, reject });
      this.transport.postMessage({ jsonrpc: "2.0", id, method, params });
    });
  }

  /** Tells the host, which does not answer. */
  notify(method: string, params: object = {}) {
    this.transport.postMessage({ jsonrpc: "2.0", method, params });
  }

  /** Stops listening. A request the host has not answered is not answered now. */
  close() {
    this.unsubscribe();
    for (const waiting of this.pending.values()) {
      waiting.reject(new McpAppRequestError(waiting.method, 0, "The app was closed"));
    }
    this.pending.clear();
  }
}
