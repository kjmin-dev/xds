// An MCP App (`text/html;profile=mcp-app`) that draws A2UI surfaces with the xds components.
//
// A host embeds the app in a frame beside a tool's result. The app greets the host
// (`ui/initialize`), takes its theme and locale, draws the A2UI messages each tool result
// carries, and sends what a person does on a surface back, as a call of a tool of the server or
// as a message in the conversation. mcp-bridge.ts is the protocol, and says which messages go
// which way.

import type { ReactCatalogComponent } from "@a2ui/react";
import { type ActionListener, type ActionPayload, MessageProcessor } from "@a2ui/web_core";
import { directionForLocale, Labels } from "@acme/ui";
import { type CSSProperties, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  type ExtendedXdsCatalog,
  subsetXdsCatalog,
  xdsBasicCatalog,
  xdsCatalog,
  xdsPointerCatalog,
} from "./index.ts";
import {
  createWindowTransport,
  extractA2uiMessages,
  extractHostContext,
  MCP_APPS_PROTOCOL_VERSION,
  McpAppBridge,
  type McpAppHostCapabilities,
  type McpAppHostContext,
  type McpAppInitializeResult,
  type McpAppTransport,
} from "./mcp-bridge.ts";
import { Surfaces } from "./surfaces.tsx";

export {
  A2UI_MIME_TYPES,
  extractA2uiMessages,
  extractHostContext,
  MCP_APPS_PROTOCOL_VERSION,
  McpAppBridge,
  type McpAppHostCapabilities,
  type McpAppHostContext,
  McpAppRequestError,
  type McpAppTransport,
} from "./mcp-bridge.ts";

type ProcessableMessages = Parameters<MessageProcessor["processMessages"]>[0];
export type A2uiMessage = Extract<ProcessableMessages, readonly unknown[]>[number];

/**
 * How what a person does on a surface reaches the agent.
 *
 * - `tool`: the action's name is a tool of the server, called with the action's context as its
 *   arguments (`tools/call`). The tool's result may carry A2UI messages, which are drawn. This
 *   is how A2UI's guide to MCP Apps writes it: the server declares those tools visible to the
 *   app (`_meta.ui.visibility: ["app"]`).
 * - `message`: the action is a message in the conversation (`ui/message`), which the model reads.
 * - `auto`: `tool` where the host passes tool calls on (`hostCapabilities.serverTools`), and
 *   `message` where it does not.
 */
export type McpAppActions = "auto" | "tool" | "message";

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
  /**
   * The origin the default transport posts to. `*` unless given: an app in a host's sandbox does
   * not know the host's origin, and hears only its parent window either way.
   */
  targetOrigin?: string;
  /** How a surface's action reaches the agent. `auto` unless given. */
  actions?: McpAppActions;
  /** The context to draw in before the host gives its own. */
  initialContext?: McpAppHostContext;
  /**
   * Also puts the theme, the contrast, the density, the direction and the language on the
   * document's root element, for an app that is the whole document: what the components draw
   * outside the app's own element, a dialog or a menu, takes them from there.
   */
  ownsDocument?: boolean;
  /** Called with every action a surface sends, whatever the host does with it. */
  onAction?: ActionListener;
  /**
   * Called when an agent's messages are refused, or the host answers an action with an error.
   * The host is told too, where it takes log messages.
   */
  onError?: (error: Error) => void;
};

export type MountedMcpApp = {
  unmount: () => void;
};

const asError = (error: unknown) => (error instanceof Error ? error : new Error(String(error)));

/**
 * One app's conversation with its host: the handshake, then messages in and actions out. Made
 * when the app is on the page, and closed when it leaves it.
 */
class Session {
  private readonly bridge: McpAppBridge;
  /** The host's capabilities, once it has answered the handshake. */
  private readonly ready: Promise<McpAppHostCapabilities>;
  private capabilities: McpAppHostCapabilities | undefined;
  private size = "";
  /** What the renderer said of the messages being drawn, each once. */
  private refused: Map<string, Error> | undefined;
  private readonly errors: { unsubscribe: () => void };
  private readonly processor: MessageProcessor<ReactCatalogComponent>;
  private readonly actions: McpAppActions;
  private readonly onContext: (context: McpAppHostContext) => void;
  private readonly onError: ((error: Error) => void) | undefined;

  constructor(
    transport: McpAppTransport,
    processor: MessageProcessor<ReactCatalogComponent>,
    actions: McpAppActions,
    onContext: (context: McpAppHostContext) => void,
    onError: ((error: Error) => void) | undefined,
  ) {
    this.processor = processor;
    this.actions = actions;
    this.onContext = onContext;
    this.onError = onError;
    // The renderer throws for a message it cannot take at all, and says the rest here: a
    // component no catalog has, a value of the wrong type.
    this.errors = processor.model.onError.subscribe((error) => {
      const refusal = new Error(`${error.code}: ${error.message}`);
      if (this.refused) this.refused.set(refusal.message, refusal);
      else this.report(refusal);
    });
    this.bridge = new McpAppBridge(
      transport,
      (_method, message) => {
        const context = extractHostContext(message);
        if (context) this.onContext(context);
        // A tool's result, or a host's own `a2ui/messages`. A tool's input, and its
        // cancellation, carry nothing to draw.
        this.draw(extractA2uiMessages(message));
      },
      // The host asks whether the app is there, and tells it before it takes the frame away.
      (method) => (method === "ping" || method === "ui/resource-teardown" ? {} : undefined),
    );
    this.ready = this.bridge
      .request("ui/initialize", {
        // The sources do not know the version they are published at, which the release sets:
        // the app names the version of the protocol it was written to instead.
        appInfo: { name: "xds-a2ui", version: MCP_APPS_PROTOCOL_VERSION },
        appCapabilities: {},
        protocolVersion: MCP_APPS_PROTOCOL_VERSION,
      })
      .then((result) => {
        const answer = (result ?? {}) as McpAppInitializeResult;
        const context = extractHostContext({ hostContext: answer.hostContext });
        if (context) this.onContext(context);
        this.capabilities = answer.hostCapabilities ?? {};
        // The host sends nothing before this, and the app nothing but the handshake.
        this.bridge.notify("ui/notifications/initialized");
        return this.capabilities;
      });
    // A host that refuses the handshake is told of by the first action that needs it.
    this.ready.catch(() => {});
  }

  /** Draws an agent's messages. Messages the renderer refuses are reported, not thrown. */
  draw(messages: readonly Record<string, unknown>[]) {
    if (messages.length === 0) return;
    // The renderer may say of one fault both ways, by throwing and by its event.
    const refused = new Map<string, Error>();
    this.refused = refused;
    try {
      this.processor.processMessages(messages as unknown as A2uiMessage[]);
    } catch (error) {
      const refusal = asError(error);
      if (![...refused.keys()].some((said) => said.includes(refusal.message)))
        refused.set(refusal.message, refusal);
    } finally {
      this.refused = undefined;
    }
    for (const refusal of refused.values()) this.report(refusal);
  }

  /** Sends what a person did on a surface to the agent, the way the app was told to. */
  async send(action: ActionPayload) {
    try {
      const capabilities = await this.ready;
      const asTool =
        this.actions === "tool" || (this.actions === "auto" && capabilities.serverTools);
      if (asTool) {
        const result = await this.bridge.request("tools/call", {
          name: action.name,
          arguments: action.context,
        });
        if ((result as { isError?: unknown } | null)?.isError === true) {
          this.report(new Error(`The tool ${action.name} answered with an error`));
        }
        this.draw(extractA2uiMessages(result));
      } else {
        await this.bridge.request("ui/message", {
          role: "user",
          content: [{ type: "text", text: JSON.stringify({ a2uiAction: action }) }],
        });
      }
    } catch (error) {
      this.report(asError(error));
    }
  }

  /** Tells the host how much room the surfaces take, once it changed, after the handshake. */
  resized(width: number, height: number) {
    const size = `${width}x${height}`;
    if (size === this.size) return;
    this.size = size;
    void this.ready.then(
      () => this.bridge.notify("ui/notifications/size-changed", { width, height }),
      () => {},
    );
  }

  private report(error: Error) {
    this.onError?.(error);
    if (this.capabilities?.logging) {
      this.bridge.notify("notifications/message", {
        level: "error",
        logger: "xds-a2ui",
        data: error.message,
      });
    }
  }

  close() {
    this.errors.unsubscribe();
    this.bridge.close();
  }
}

/**
 * Renders A2UI surfaces inside an MCP Apps host, in the host's theme and locale, and sends the
 * actions a person takes on them back to the agent.
 */
export function XdsMcpApp({
  initialMessages,
  only,
  catalogId,
  baseCatalog,
  transport,
  targetOrigin = "*",
  actions = "auto",
  initialContext,
  ownsDocument = false,
  onAction,
  onError,
}: XdsMcpAppProps) {
  const [context, setContext] = useState<McpAppHostContext>(() => initialContext ?? {});
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  // The session of the app while it is on the page, which the processor's listener sends
  // actions through: the processor is made once, before there is a session.
  const [link] = useState<{ session?: Session }>(() => ({}));

  const [processor] = useState(() => {
    const core =
      only && only.length > 0
        ? subsetXdsCatalog({ components: only, catalogId, base: baseCatalog }).catalog
        : (baseCatalog?.catalog ?? xdsCatalog);
    const instance = new MessageProcessor<ReactCatalogComponent>(
      [xdsBasicCatalog, core, xdsPointerCatalog],
      (action) => {
        void link.session?.send(action);
        return onAction?.(action);
      },
    );
    if (initialMessages && initialMessages.length > 0) {
      instance.processMessages([...initialMessages]);
    }
    return instance;
  });

  useEffect(() => {
    // After the effects of this commit: in development React mounts a component, takes it away
    // and mounts it again, and the host is to be greeted once.
    let session: Session | undefined;
    let left = false;
    queueMicrotask(() => {
      if (left) return;
      session = new Session(
        transport ?? createWindowTransport(targetOrigin),
        processor,
        actions,
        (next) => setContext((previous) => ({ ...previous, ...next })),
        onError,
      );
      link.session = session;
    });
    return () => {
      left = true;
      session?.close();
      if (link.session === session) link.session = undefined;
    };
    // The host is greeted once for the app's time on the page: a new transport or a new way to
    // send actions is a new app, which its parent gives a new key.
  }, [processor, link]);

  // How much room the surfaces take, as it changes: a host that left the frame's height to the
  // app resizes the frame to it.
  useEffect(() => {
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const { width, height } = element.getBoundingClientRect();
      link.session?.resized(Math.ceil(width), Math.ceil(height));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, link]);

  const dir = context.dir ?? (context.locale ? directionForLocale(context.locale) : undefined);
  useEffect(() => {
    if (!ownsDocument) return;
    const root = document.documentElement;
    const attributes: [string, string | undefined][] = [
      ["data-theme", context.theme],
      ["data-contrast", context.contrast],
      ["data-density", context.density],
      ["dir", dir],
      ["lang", context.locale],
    ];
    for (const [name, value] of attributes) {
      if (value === undefined) root.removeAttribute(name);
      else root.setAttribute(name, value);
    }
  }, [ownsDocument, context.theme, context.contrast, context.density, context.locale, dir]);

  // The room a host asks the app to leave clear at its edges, as a phone's does.
  const insets = context.safeAreaInsets;
  const style: CSSProperties | undefined = insets
    ? {
        paddingTop: insets.top,
        paddingRight: insets.right,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
      }
    : undefined;
  return (
    <div
      ref={setElement}
      className="acme-mcp-app"
      data-theme={context.theme}
      data-contrast={context.contrast}
      data-density={context.density}
      dir={dir}
      lang={context.locale}
      style={style}
    >
      {/* The components' own words, a dialog's close button or a calendar's months, in the
          host's language where xds has it. Also before the host has named one, so that the
          surfaces are not drawn anew, without what a person typed in them, once it does. */}
      <Labels locale={context.locale}>
        <Surfaces processor={processor} />
      </Labels>
    </div>
  );
}

/** A JSON value a host or a server wrote into the app's document, by the element's ID. */
function embedded(id: string): unknown {
  if (typeof document === "undefined") return undefined;
  const text = document.getElementById(id)?.textContent;
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The options a document gives the app in `<script type="application/json"
 * id="xds-a2ui-options">`: what `xds a2ui mcp-app` writes into the page it makes.
 */
function embeddedOptions(): Pick<XdsMcpAppProps, "only" | "catalogId" | "actions"> {
  const options = embedded("xds-a2ui-options");
  if (typeof options !== "object" || options === null) return {};
  const { only, catalogId, actions } = options as Record<string, unknown>;
  return {
    ...(Array.isArray(only) && only.every((name) => typeof name === "string") ? { only } : {}),
    ...(typeof catalogId === "string" ? { catalogId } : {}),
    ...(actions === "auto" || actions === "tool" || actions === "message" ? { actions } : {}),
  };
}

/**
 * Mounts `<XdsMcpApp />` into `container`, as the app of the whole document. What the document
 * embeds is read where `options` leaves it out: the options in `#xds-a2ui-options`, and messages
 * to draw at once in `#xds-a2ui-initial`.
 */
export function mountXdsMcpApp(container: Element, options: XdsMcpAppProps = {}): MountedMcpApp {
  const initialMessages =
    options.initialMessages ??
    (extractA2uiMessages(embedded("xds-a2ui-initial")) as unknown as A2uiMessage[]);
  const root = createRoot(container);
  root.render(
    <XdsMcpApp
      ownsDocument
      {...embeddedOptions()}
      {...options}
      initialMessages={initialMessages}
    />,
  );
  return {
    unmount() {
      root.unmount();
    },
  };
}
