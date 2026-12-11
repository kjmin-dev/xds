// The MCP App that @xds/a2ui-react ships as one page, in a host that is not xds's: the part of
// the A2UI extension's consumer check (a2ui-consumer.ts) that holds `mcp-app.html` to the MCP
// Apps specification.
//
// The package's own tests run the app against a host written here, from the specification. This
// runs the published page against the specification's own host, `AppBridge` of
// `@modelcontextprotocol/ext-apps`, in the frame a host draws an app in: a sandbox with scripts
// and without the page's origin, where storage throws and nothing is fetched. The bridge
// validates every message the app sends against the specification's schemas, so an app that
// greets it wrongly never gets its first tool result. The host then plays one round of what a
// server and a person do: a tool's result with A2UI messages in it, a press on the surface's
// button, the tool call that comes back, and the result of that call.
//
// The host's packages are installed apart from the app's: the bridge asks for zod 4 and the
// MCP SDK, and the app has A2UI's renderer with zod 3.

import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Browser } from "playwright";

/** The specification's host, and what it asks an app's host to have beside it. */
const HOST_PACKAGES = {
  "@modelcontextprotocol/ext-apps": "2.0.4",
  "@modelcontextprotocol/client": "2.5.0",
  "@modelcontextprotocol/core": "2.5.0",
  zod: "4.6.7",
};

const CATALOG = "https://xds.studiocyf.app/a2ui/v1/catalog.json";
const BASIC = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

/** A tool's result that carries A2UI messages as A2UI's guide to MCP Apps does. */
const result = (messages: unknown[]) => ({
  content: [
    {
      type: "resource",
      resource: {
        uri: "a2ui://deployment",
        mimeType: "application/a2ui+json",
        text: JSON.stringify(messages),
      },
    },
  ],
});

/** What the server's entry tool answers with: a card, laid out by the basic catalog. */
const FIRST = result([
  { version: "1.0", createSurface: { surfaceId: "deployment", catalogId: CATALOG } },
  {
    version: "1.0",
    updateComponents: {
      surfaceId: "deployment",
      components: [
        { id: "root", component: "Column", "@catalogId": BASIC, children: ["card"] },
        {
          id: "card",
          component: "Card",
          title: "Release 1.5.0",
          children: ["status"],
          actions: ["approve"],
        },
        { id: "status", component: "Text", text: "Deployment ready" },
        {
          id: "approve",
          component: "Button",
          label: "Approve",
          variant: "primary",
          onPress: { event: { name: "approve_deploy", context: { env: "prod" } } },
        },
      ],
    },
  },
]);

/** What the tool the button calls answers with: the same surface, one component changed. */
const SECOND = result([
  {
    version: "1.0",
    updateComponents: {
      surfaceId: "deployment",
      components: [{ id: "status", component: "Text", text: "Deployed to prod" }],
    },
  },
]);

/** The host's page: the app in a sandboxed frame, and the specification's bridge to it. */
const MAIN = `import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";

const log = (window.xdsHost = {
  initialized: false, app: undefined, calls: [], messages: [], sizes: [], logs: [], failed: undefined,
});
try {
  const html = await (await fetch("/mcp-app.html")).text();
  const frame = document.body.appendChild(document.createElement("iframe"));
  // As a host draws an app: scripts, and no origin of its own.
  frame.setAttribute("sandbox", "allow-scripts");
  frame.style.cssText = "width: 480px; height: 40px; border: 0";
  const bridge = new AppBridge(
    null,
    { name: "xds-consumer-host", version: "1.0.0" },
    { serverTools: {}, logging: {} },
    { hostContext: { theme: "dark", locale: "ko", displayMode: "inline" } },
  );
  bridge.oninitialized = () => {
    log.initialized = true;
    log.app = bridge.getAppVersion();
    void bridge.sendToolResult(${JSON.stringify(FIRST)});
  };
  bridge.oncalltool = async (params) => {
    log.calls.push(params);
    return ${JSON.stringify(SECOND)};
  };
  bridge.onmessage = async (params) => {
    log.messages.push(params);
    return {};
  };
  bridge.onsizechange = (params) => {
    log.sizes.push(params);
    if (params.height) frame.style.height = params.height + "px";
  };
  bridge.onloggingmessage = (params) => log.logs.push(params);
  window.xdsTeardown = () => bridge.teardownResource({});
  // Listening before the app is there to speak.
  await bridge.connect(new PostMessageTransport(frame.contentWindow, frame.contentWindow));
  frame.srcdoc = html;
} catch (error) {
  log.failed = String(error);
}
`;

type HostLog = {
  initialized: boolean;
  app?: { name?: string };
  calls: { name: string; arguments: unknown }[];
  messages: unknown[];
  sizes: { width?: number; height?: number }[];
  logs: unknown[];
  failed?: string;
};

/**
 * Runs the page `app` installed (`node_modules/@xds/a2ui-react/mcp-app.html`) in the
 * specification's host. `serve` starts a dev server on a directory and gives its address.
 */
export async function checkMcpApp(
  browser: Browser,
  work: string,
  app: string,
  serve: (root: string) => Promise<string>,
) {
  const host = join(work, "mcp-host");
  await mkdir(join(host, "public"), { recursive: true });
  await writeFile(
    join(host, "package.json"),
    `${JSON.stringify(
      { name: "xds-a2ui-mcp-host", private: true, type: "module", dependencies: HOST_PACKAGES },
      null,
      2,
    )}\n`,
  );
  await writeFile(
    join(host, "index.html"),
    // No icon to ask the server for: a request that fails is an error of the page's.
    '<!doctype html><html><head><meta charset="utf-8" /><link rel="icon" href="data:," /></head>' +
      '<body><script type="module" src="/main.js"></script></body></html>\n',
  );
  await writeFile(join(host, "main.js"), MAIN);
  // The page as the package's own export gives it, which a server reads the same way.
  await copyFile(
    join(app, "node_modules/@xds/a2ui-react/mcp-app.html"),
    join(host, "public/mcp-app.html"),
  );
  // From the registry, not the cache first: these are not the app's packages, and a cache that
  // has an older list of their versions refuses the newest.
  execFileSync("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], {
    cwd: host,
    stdio: ["ignore", "inherit", "inherit"],
  });

  const page = await browser.newPage();
  const problems: string[] = [];
  // The frame's too: a page that reads storage in a sandbox, or names a file to fetch, says so
  // here and nowhere else.
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  const read = () => page.evaluate(() => (window as unknown as { xdsHost: HostLog }).xdsHost);
  try {
    await page.goto(await serve(host));
    const frame = page.frameLocator("iframe");
    await frame.getByText("Deployment ready").waitFor({ timeout: 30_000 });
    // The host's theme and language, on the document the app is the whole of.
    await frame.locator('html[data-theme="dark"][lang="ko"]').waitFor({ state: "attached" });
    await frame.getByRole("button", { name: "Approve" }).click();
    await frame.getByText("Deployed to prod").waitFor();
    // How much room the card takes, which the host gave the frame.
    await page.waitForFunction(
      () => ((window as unknown as { xdsHost: HostLog }).xdsHost.sizes.at(-1)?.height ?? 0) > 60,
    );
    await page.evaluate(() =>
      (window as unknown as { xdsTeardown: () => Promise<unknown> }).xdsTeardown(),
    );

    const log = await read();
    assert.equal(log.failed, undefined);
    assert.equal(log.initialized, true, "the app finished the handshake");
    assert.equal(log.app?.name, "xds-a2ui");
    assert.deepEqual(log.calls, [{ name: "approve_deploy", arguments: { env: "prod" } }]);
    // A host that passes tool calls on gets the action as one, and not as a message too.
    assert.deepEqual(log.messages, []);
    assert.deepEqual(log.logs, [], "the renderer took every message");
    assert.deepEqual(problems, [], "the page and its frame logged no error");
  } catch (error) {
    const log = await read().catch(() => undefined);
    throw new Error(
      `The MCP App did not run in the specification's host: ${error instanceof Error ? error.message : String(error)}\n` +
        `host: ${JSON.stringify(log)}\nerrors: ${JSON.stringify(problems)}`,
      { cause: error },
    );
  } finally {
    await page.close();
  }
}
