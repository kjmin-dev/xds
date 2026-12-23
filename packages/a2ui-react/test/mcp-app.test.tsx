import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import { MessageProcessor } from "@a2ui/web_core";
import { StrictMode, useLayoutEffect } from "react";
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
  xdsCatalog,
} from "../src/index.ts";
import {
  type A2uiMessage,
  extractA2uiMessages,
  extractHostContext,
  MCP_APPS_PROTOCOL_VERSION,
  type McpAppTransport,
  mountXdsMcpApp,
  XdsMcpApp,
} from "../src/mcp-app.tsx";
import { createWindowTransport } from "../src/mcp-bridge.ts";
import { Surfaces } from "../src/surfaces.tsx";

let root: Root | undefined;
afterEach(() => {
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
  for (const name of ["data-theme", "data-contrast", "data-density", "dir", "lang"]) {
    document.documentElement.removeAttribute(name);
  }
});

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

type Rpc = {
  jsonrpc?: unknown;
  id?: unknown;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code?: number };
};

type HostOptions = {
  capabilities?: Record<string, object>;
  context?: Record<string, unknown>;
  /** The server's tools, which answer a `tools/call` the host passes on. */
  tool?: (name: string, args: Record<string, unknown>) => Record<string, unknown>;
};

/**
 * A host that keeps to the MCP Apps specification, and holds the app to it: everything the app
 * says is checked for its shape and its place in the conversation, and what does not belong is a
 * violation. The host itself says nothing before the app is initialized, as the specification
 * asks of one.
 */
function createHost({ capabilities = {}, context = {}, tool }: HostOptions = {}) {
  const received: Rpc[] = [];
  const violations: string[] = [];
  let listener: ((message: unknown) => void) | undefined;
  let greeted = false;
  let answered = false;
  let initialized = false;
  const waiting: unknown[] = [];
  const deliver = (message: unknown) => queueMicrotask(() => listener?.(message));
  const answer = (id: unknown, result: unknown) => deliver({ jsonrpc: "2.0", id, result });
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

  const transport: McpAppTransport = {
    postMessage(message) {
      const rpc = message as Rpc;
      received.push(rpc);
      if (rpc.jsonrpc !== "2.0") violations.push("a message that is not JSON-RPC 2.0");
      if (rpc.method === undefined) return; // The app's answer to a request of the host's.
      const request = rpc.id !== undefined;
      const params = rpc.params ?? {};
      const must = (holds: boolean, what: string) => {
        if (!holds) violations.push(`${rpc.method}: ${what}`);
      };
      if (!greeted) must(rpc.method === "ui/initialize", "sent before ui/initialize");
      switch (rpc.method) {
        case "ui/initialize": {
          must(request, "is a request");
          must(!greeted, "sent twice");
          const info = params.appInfo;
          must(isObject(info) && typeof info.name === "string", "names the app");
          must(isObject(info) && typeof info.version === "string", "gives the app's version");
          must(isObject(params.appCapabilities), "has appCapabilities");
          must(params.protocolVersion === MCP_APPS_PROTOCOL_VERSION, "names the version");
          greeted = true;
          queueMicrotask(() => {
            answered = true;
            listener?.({
              jsonrpc: "2.0",
              id: rpc.id,
              result: {
                protocolVersion: MCP_APPS_PROTOCOL_VERSION,
                hostInfo: { name: "test-host", version: "1.0.0" },
                hostCapabilities: capabilities,
                hostContext: context,
              },
            });
          });
          break;
        }
        case "ui/notifications/initialized":
          must(!request, "is a notification");
          must(answered, "sent before the host answered ui/initialize");
          must(!initialized, "sent twice");
          initialized = true;
          for (const message of waiting.splice(0)) deliver(message);
          break;
        case "tools/call":
          must(request && initialized, "is a request, after the handshake");
          must("serverTools" in capabilities, "sent to a host that passes no tool calls on");
          must(typeof params.name === "string", "names the tool");
          must(isObject(params.arguments), "has the arguments as an object");
          answer(
            rpc.id,
            tool?.(String(params.name), params.arguments as Record<string, unknown>) ?? {
              content: [],
            },
          );
          break;
        case "ui/message": {
          must(request && initialized, "is a request, after the handshake");
          must(params.role === "user", "is the user's");
          const blocks = params.content;
          must(
            Array.isArray(blocks) &&
              blocks.length > 0 &&
              blocks.every(
                (block) =>
                  isObject(block) && block.type === "text" && typeof block.text === "string",
              ),
            "has its content as a list of text blocks",
          );
          must(Object.keys(params).toSorted().join() === "content,role", "has no other params");
          answer(rpc.id, {});
          break;
        }
        case "ui/notifications/size-changed":
          must(!request && initialized, "is a notification, after the handshake");
          must(
            typeof params.width === "number" && typeof params.height === "number",
            "gives a width and a height",
          );
          break;
        case "notifications/message":
          must(!request && initialized, "is a notification, after the handshake");
          must("logging" in capabilities, "sent to a host that takes no log messages");
          must(typeof params.level === "string", "has a level");
          break;
        default:
          violations.push(`${rpc.method} is no method of an app`);
      }
    },
    subscribe(next) {
      listener = next;
      return () => {
        if (listener === next) listener = undefined;
      };
    },
  };

  /** Tells the app, once it is initialized: the host sends nothing before. */
  const send = (method: string, params: Record<string, unknown>, id?: number) => {
    const message = { jsonrpc: "2.0", ...(id === undefined ? {} : { id }), method, params };
    if (initialized) deliver(message);
    else waiting.push(message);
  };
  return {
    transport,
    received,
    violations,
    send,
    /** The app's messages of one method. */
    of: (method: string) => received.filter((rpc) => rpc.method === method),
    /** The app's answer to a request of the host's, by its ID. */
    answerTo: (id: number) => received.find((rpc) => rpc.method === undefined && rpc.id === id),
    isInitialized: () => initialized,
  };
}

/** A tool's result that carries A2UI messages the way A2UI's guide to MCP Apps does. */
const a2uiResult = (messages: unknown[], mimeType = "application/a2ui+json") => ({
  content: [
    { type: "text", text: "A card to approve the deployment." },
    {
      type: "resource",
      resource: { uri: "a2ui://card", mimeType, text: JSON.stringify(messages) },
    },
  ],
});

function draw(element: React.ReactNode) {
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  flushSync(() => root?.render(element));
  return container;
}

describe("what a host sends", () => {
  const messages = sampleMessages(XDS_CATALOG_ID);

  test("carries A2UI messages as a resource, in structured content or as JSON text", () => {
    expect(extractA2uiMessages(a2uiResult(messages))).toHaveLength(2);
    expect(extractA2uiMessages(a2uiResult(messages, "application/json+a2ui"))).toHaveLength(2);
    // A notification's params and a response's result are a tool's result too.
    expect(
      extractA2uiMessages({
        jsonrpc: "2.0",
        method: "ui/notifications/tool-result",
        params: a2uiResult(messages),
      }),
    ).toHaveLength(2);
    expect(
      extractA2uiMessages({ jsonrpc: "2.0", id: 4, result: a2uiResult(messages) }),
    ).toHaveLength(2);
    expect(
      extractA2uiMessages({ params: { structuredContent: { a2uiMessages: messages } } }),
    ).toHaveLength(2);
    expect(
      extractA2uiMessages({
        params: { content: [{ type: "text", text: JSON.stringify({ a2uiMessages: messages }) }] },
      }),
    ).toHaveLength(2);
    expect(extractA2uiMessages(messages)).toHaveLength(2);
    expect(extractA2uiMessages(messages[0])).toHaveLength(1);
    // A resource of another type is not for the renderer, whatever it holds, nor is prose.
    expect(extractA2uiMessages(a2uiResult(messages, "application/json"))).toEqual([]);
    expect(extractA2uiMessages({ params: { content: [{ type: "text", text: "Done." }] } })).toEqual(
      [],
    );
    expect(
      extractA2uiMessages({ method: "ui/notifications/tool-input", params: { arguments: {} } }),
    ).toEqual([]);
    expect(extractA2uiMessages(undefined)).toEqual([]);
  });

  test("says its context in the handshake's answer and in each change", () => {
    const context = {
      theme: "dark",
      locale: "ko-KR",
      platform: "mobile",
      deviceCapabilities: { touch: true, hover: false },
      safeAreaInsets: { top: 12, right: 0, bottom: 24, left: 0 },
      // What the specification has and the app does not use.
      displayMode: "inline",
      timeZone: "Asia/Seoul",
    };
    const { displayMode: _mode, timeZone: _zone, ...used } = context;
    expect(extractHostContext({ hostContext: context })).toEqual(used);
    expect(
      extractHostContext({
        jsonrpc: "2.0",
        method: "ui/notifications/host-context-changed",
        params: { theme: "light", contrast: "more", density: "compact", dir: "rtl" },
      }),
    ).toEqual({ theme: "light", contrast: "more", density: "compact", dir: "rtl" });
    expect(extractHostContext({ theme: "dark" })).toEqual({ theme: "dark" });
    // A value the app does not know is left out, and another message has no context in it.
    expect(extractHostContext({ theme: "sepia", locale: "" })).toBeNull();
    expect(
      extractHostContext({
        jsonrpc: "2.0",
        method: "ui/notifications/tool-result",
        params: { theme: "dark" },
      }),
    ).toBeNull();
    expect(extractHostContext("dark")).toBeNull();
  });

  test("is heard from the window that embeds the app, and from no other", () => {
    const heard: unknown[] = [];
    const unsubscribe = createWindowTransport("*").subscribe((message) => heard.push(message));
    // The tests run in a frame of the runner's page: its parent is the host here.
    expect(window.parent).not.toBe(window);
    window.dispatchEvent(new MessageEvent("message", { data: "from itself", source: window }));
    window.dispatchEvent(new MessageEvent("message", { data: "from nowhere" }));
    window.dispatchEvent(
      new MessageEvent("message", { data: "from the host", source: window.parent }),
    );
    unsubscribe();
    window.dispatchEvent(new MessageEvent("message", { data: "too late", source: window.parent }));
    expect(heard).toEqual(["from the host"]);
  });
});

describe("XdsMcpApp", () => {
  const catalogId = "https://app.example.com/a2ui/v1/mcp-host.json";
  const app = (host: ReturnType<typeof createHost>, props: Partial<XdsMcpAppPropsForTest> = {}) => (
    <XdsMcpApp
      only={["Card", "Text", "Button"]}
      catalogId={catalogId}
      transport={host.transport}
      {...props}
    />
  );

  test("greets the host before anything else, and draws in the context it answers with", async () => {
    const host = createHost({ context: { theme: "dark", locale: "ar", displayMode: "inline" } });
    const container = draw(app(host));
    await expect.poll(() => host.isInitialized()).toBe(true);
    expect(host.received.map((rpc) => rpc.method)).toEqual([
      "ui/initialize",
      "ui/notifications/initialized",
    ]);

    const wrapper = container.querySelector(".acme-mcp-app");
    await expect.poll(() => wrapper?.getAttribute("data-theme")).toBe("dark");
    // Arabic is laid out from the right, and the components' own labels are in it.
    expect(wrapper?.getAttribute("dir")).toBe("rtl");
    expect(wrapper?.getAttribute("lang")).toBe("ar");
    // The app is a part of the page here, and leaves the page's own element alone.
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);

    // A change carries what changed: the theme goes, and the locale stays.
    host.send("ui/notifications/host-context-changed", {
      theme: "light",
      contrast: "more",
      density: "compact",
      safeAreaInsets: { top: 8, right: 0, bottom: 16, left: 0 },
    });
    await expect.poll(() => wrapper?.getAttribute("data-theme")).toBe("light");
    expect(wrapper?.getAttribute("data-contrast")).toBe("more");
    expect(wrapper?.getAttribute("data-density")).toBe("compact");
    expect(wrapper?.getAttribute("dir")).toBe("rtl");
    expect((wrapper as HTMLElement).style.paddingBottom).toBe("16px");
    expect(host.violations).toEqual([]);
  });

  test("draws a surface that comes after it is drawn and before it listens", async () => {
    const processor = new MessageProcessor<ReactCatalogComponent>([xdsCatalog]);
    // A layout effect runs with the render's commit, before the effect that listens: where a
    // host's message lands now and then on a slow machine.
    const Arrives = () => {
      useLayoutEffect(() => {
        processor.processMessages(sampleMessages(XDS_CATALOG_ID));
      }, []);
      return null;
    };
    const container = draw(
      <>
        <Surfaces processor={processor} />
        <Arrives />
      </>,
    );
    await expect.poll(() => container.textContent).not.toBe("");
  });

  test("keeps its surfaces, and what a person typed in them, as the host names its language", async () => {
    const host = createHost();
    const initialMessages = [
      { version: "1.0", createSurface: { surfaceId: "note", catalogId } },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "note",
          components: [
            { id: "root", component: "TextField", label: "Note", value: { "@path": "/note" } },
          ],
        },
      },
    ] as unknown as A2uiMessage[];
    const container = draw(app(host, { only: ["TextField"], initialMessages }));
    const field = page.getByRole("textbox", { name: "Note" });
    await field.fill("Typed before");
    const element = field.element();
    await expect.poll(() => host.isInitialized()).toBe(true);
    host.send("ui/notifications/host-context-changed", { locale: "ko" });
    await expect
      .poll(() => container.querySelector(".acme-mcp-app")?.getAttribute("lang"))
      .toBe("ko");
    expect(field.element()).toBe(element);
    await expect.element(field).toHaveValue("Typed before");
  });

  test("draws a tool's result and answers a press with a tool call, whose result it draws", async () => {
    const onAction = vi.fn();
    const calls: [string, Record<string, unknown>][] = [];
    const host = createHost({
      capabilities: { serverTools: {} },
      tool: (name, args) => {
        calls.push([name, args]);
        return a2uiResult([
          {
            version: "1.0",
            updateComponents: {
              surfaceId: "mcp-card",
              components: [
                { id: "title", component: "Text", text: "Deployed to prod", variant: "heading" },
              ],
            },
          },
        ]);
      },
    });
    draw(app(host, { onAction }));
    // Sent at once, and delivered once the app is initialized, as a host's first result is.
    host.send("ui/notifications/tool-input", { arguments: { env: "prod" } });
    host.send("ui/notifications/tool-result", a2uiResult(sampleMessages(catalogId)));

    await expect.element(page.getByText("Deployment ready")).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).click();

    await expect.element(page.getByText("Deployed to prod")).toBeVisible();
    expect(calls).toEqual([["approve_deploy", { env: "prod" }]]);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(host.of("ui/message")).toEqual([]);
    expect(host.violations).toEqual([]);
  });

  test("sends a press as a message where the host passes no tool calls on", async () => {
    const host = createHost({ capabilities: { message: { text: {} } } });
    draw(app(host));
    host.send("ui/notifications/tool-result", a2uiResult(sampleMessages(catalogId)));
    await page.getByRole("button", { name: "Approve" }).click();

    await expect.poll(() => host.of("ui/message")).toHaveLength(1);
    const [sent] = host.of("ui/message");
    const [block] = (sent?.params?.content ?? []) as { text: string }[];
    expect(JSON.parse(block?.text ?? "{}")).toMatchObject({
      a2uiAction: { name: "approve_deploy", surfaceId: "mcp-card", context: { env: "prod" } },
    });
    expect(host.of("tools/call")).toEqual([]);
    expect(host.violations).toEqual([]);
  });

  test("sends a press the way it is told to, whatever the host says it can do", async () => {
    const host = createHost({ capabilities: { serverTools: {}, message: {} } });
    draw(app(host, { actions: "message" }));
    host.send("ui/notifications/tool-result", a2uiResult(sampleMessages(catalogId)));
    await page.getByRole("button", { name: "Approve" }).click();
    await expect.poll(() => host.of("ui/message")).toHaveLength(1);
    expect(host.of("tools/call")).toEqual([]);
    expect(host.violations).toEqual([]);
  });

  test("tells the host how much room the surfaces take, after the handshake", async () => {
    const host = createHost();
    draw(app(host));
    host.send("ui/notifications/tool-result", a2uiResult(sampleMessages(catalogId)));
    await expect.element(page.getByText("Deployment ready")).toBeVisible();
    await expect
      .poll(() => Number(host.of("ui/notifications/size-changed").at(-1)?.params?.height ?? 0))
      .toBeGreaterThan(40);
    // Each size once: a host resizes its frame for every one it is told of.
    const sizes = host
      .of("ui/notifications/size-changed")
      .map((rpc) => `${String(rpc.params?.width)}x${String(rpc.params?.height)}`);
    expect(new Set(sizes).size).toBe(sizes.length);
    expect(host.violations).toEqual([]);
  });

  test("answers the host's ping and teardown, and refuses a method it does not have", async () => {
    const host = createHost();
    draw(app(host));
    host.send("ping", {}, 101);
    host.send("ui/resource-teardown", {}, 102);
    host.send("ui/unheard-of", {}, 103);
    await expect.poll(() => host.answerTo(103)).toBeDefined();
    expect(host.answerTo(101)).toEqual({ jsonrpc: "2.0", id: 101, result: {} });
    expect(host.answerTo(102)).toEqual({ jsonrpc: "2.0", id: 102, result: {} });
    expect(host.answerTo(103)?.error?.code).toBe(-32601);
    expect(host.violations).toEqual([]);
  });

  test("reports messages the renderer refuses, and draws the next ones", async () => {
    const errors: Error[] = [];
    const host = createHost({ capabilities: { logging: {} } });
    draw(app(host, { onError: (error) => errors.push(error) }));
    host.send(
      "ui/notifications/tool-result",
      a2uiResult([
        { version: "1.0", createSurface: { surfaceId: "broken", catalogId } },
        {
          version: "1.0",
          updateComponents: {
            surfaceId: "broken",
            components: [{ id: "root", component: "Hologram" }],
          },
        },
      ]),
    );
    await expect.poll(() => errors).toHaveLength(1);
    await expect.poll(() => host.of("notifications/message")).toHaveLength(1);
    expect(host.of("notifications/message")[0]?.params).toMatchObject({
      level: "error",
      logger: "xds-a2ui",
    });
    host.send("ui/notifications/tool-result", a2uiResult(sampleMessages(catalogId)));
    await expect.element(page.getByText("Deployment ready")).toBeVisible();
    expect(host.violations).toEqual([]);
  });

  test("greets the host once where React mounts a component twice", async () => {
    const host = createHost();
    draw(<StrictMode>{app(host)}</StrictMode>);
    await expect.poll(() => host.isInitialized()).toBe(true);
    host.send("ui/notifications/tool-result", a2uiResult(sampleMessages(catalogId)));
    await expect.element(page.getByText("Deployment ready")).toBeVisible();
    expect(host.of("ui/initialize")).toHaveLength(1);
    expect(host.violations).toEqual([]);
  });

  test("mounts as the whole document, with the options and the messages the document embeds", async () => {
    const embed = (id: string, value: unknown) => {
      const script = document.body.appendChild(document.createElement("script"));
      script.type = "application/json";
      script.id = id;
      script.textContent = JSON.stringify(value);
    };
    embed("xds-a2ui-initial", sampleMessages(catalogId));
    embed("xds-a2ui-options", { only: ["Card", "Text", "Button"], catalogId, actions: "message" });
    const host = createHost({
      capabilities: { serverTools: {}, message: {} },
      context: { theme: "dark", locale: "ko" },
    });
    const mounted = mountXdsMcpApp(document.body.appendChild(document.createElement("div")), {
      transport: host.transport,
    });

    // The catalog is the narrowed one the options name, or the messages would be refused.
    await expect.element(page.getByText("Deployment ready")).toBeVisible();
    // A dialog or a menu is drawn outside the app's element, and takes the theme from the
    // document's.
    await expect.poll(() => document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.getAttribute("lang")).toBe("ko");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
    await page.getByRole("button", { name: "Approve" }).click();
    await expect.poll(() => host.of("ui/message")).toHaveLength(1);
    expect(host.violations).toEqual([]);
    mounted.unmount();
  });
});

type XdsMcpAppPropsForTest = Parameters<typeof XdsMcpApp>[0];
