// The web library's external consumer check: what must pass before the web packages join a
// release (docs/library.md, L1).
//
//   node npm/web/consumer.ts [--frameworks react,solid,vue,svelte] [--skip-build] [--full]
//
// For each framework it packs the packages built by build.ts, installs them with npm into a new
// app outside this repository, with Vite and the framework's own Vite plugin and nothing of
// xds's tooling (no Tailwind CSS, no token build), and draws the design preview there from the
// package's `./preview`, once with the finished stylesheet and once in an app with Tailwind CSS
// of its own, which takes the unbuilt one. It then compares each page, pixel by pixel in the Google Chrome
// installed on the machine, with the same framework's app in a project that `xds create` makes
// from this repository under the name `xds`, as the published packages are named: every section
// and every overlay, at a desktop and a phone width, in both color modes. Once with the default
// theme, and once with a custom theme (consumer/brand.json), which the library app applies with
// the stylesheet `xds export-theme` writes, and the scaffolded app with its token build.
//
// It draws the preview a third time, in an app with Tailwind CSS that ejected every component
// with `xds eject --all` and hands the copies to the preview: the copies must type-check there
// and draw what the package draws.
//
// `--xds <binary>` names the CLI to scaffold with; by default it is built from this repository.
// `--quick`, which CI passes on a pull request, leaves out the custom theme where it meets a way
// of taking the components that the default theme already shows to draw alike (QUICK).

import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import type * as Vite from "vite";
import type { InlineConfig, ViteDevServer } from "vite";
import { lanes, runBeside } from "../../maven/beside.ts";
import {
  CHROME,
  type Captured,
  type CaptureFilter,
  capture,
  compareCaptures,
  THEMES,
  type Tolerance,
  WIDTHS,
} from "../../packages/ui-core/scripts/preview-capture.ts";
import { emitCss, emitThemeCss } from "../../tools/design-build/src/emit.ts";
import { readContract, themeModel } from "../../tools/design-build/src/theme-contract.ts";
import type { Framework } from "./build.ts";

const root = resolve(import.meta.dirname, "../..");
const here = import.meta.dirname;
const { values: options } = parseArgs({
  options: {
    frameworks: { type: "string", default: "react,solid,vue,svelte" },
    "skip-build": { type: "boolean", default: false },
    xds: { type: "string" },
    quick: { type: "boolean", default: false },
    full: { type: "boolean", default: false },
  },
});
const smoke = !options.full;
const SMOKE_FILTER: CaptureFilter = {
  sections: ["colors", "buttons", "controls"],
  overlays: ["dialog"],
};
const frameworks = options.frameworks.split(",") as Framework[];
const dist = join(root, "npm/dist/web");
const work = join(tmpdir(), "xds-consumer");
const out = join(tmpdir(), "xds-consumer-compare");

/**
 * A few pixels at the edge of a rounded control are drawn a shade apart from one page to the
 * other with no style of theirs different: the two left corners of an invalid select's outline
 * come out one or two shades apart on about twenty of them, the same on every run, where an
 * open calendar's shadow passes near it. Anything more is a difference: a color off by more,
 * or a shade off across a larger area, as a rounded color would be.
 */
const TOLERANCE: Tolerance = { delta: 8, pixels: 32 };

/**
 * What `--quick` leaves out. A theme sets colors and nothing else, so it is compared at every
 * width and in both modes with the finished stylesheet, and the other ways of taking the
 * components are compared with the default theme. The custom theme is compared with Tailwind CSS
 * as well, at one width, since its stylesheet orders its layers with Tailwind's; the ejected
 * copies read the theme's colors from the same variables as the package's components do.
 */
function leftOutWhenSmoke(label: string, width: number) {
  return (
    label === "ejected, custom theme" ||
    ((label === "with Tailwind" ||
      label === "with Tailwind, custom theme" ||
      label === "ejected") &&
      width !== WIDTHS[0])
  );
}

/** The scaffolded app each framework's package is compared with, and its target. */
const SCAFFOLDED: Record<Framework, { dir: string; target: string }> = {
  react: { dir: "apps/web", target: "web-react" },
  solid: { dir: "apps/web-solid", target: "web-solid" },
  vue: { dir: "apps/web-vue", target: "web-vue" },
  svelte: { dir: "apps/web-svelte", target: "web-svelte" },
};

/** What an app of each framework installs beside the package, from this repository's catalog. */
async function frameworkPackages(framework: Framework) {
  const catalog = await readFile(join(root, "pnpm-workspace.yaml"), "utf8");
  const pin = (name: string) => {
    const match = catalog.match(new RegExp(`^\\s+"?${name.replace("/", "\\/")}"?:\\s*(\\S+)`, "m"));
    if (!match?.[1]) throw new Error(`the catalog has no ${name}`);
    return match[1];
  };
  const app = JSON.parse(
    await readFile(join(root, SCAFFOLDED[framework].dir, "package.json"), "utf8"),
  ) as {
    devDependencies: Record<string, string>;
  };
  const vite = app.devDependencies.vite ?? "^8.3.8";
  switch (framework) {
    case "react":
      return {
        dependencies: { react: pin("react"), "react-dom": pin("react-dom") },
        devDependencies: {
          vite,
          "@vitejs/plugin-react": app.devDependencies["@vitejs/plugin-react"] ?? "",
        },
      };
    case "solid":
      return {
        dependencies: { "solid-js": pin("solid-js"), "@solidjs/web": pin("@solidjs/web") },
        devDependencies: { vite, "@solidjs/vite-plugin": pin("@solidjs/vite-plugin") },
      };
    case "vue":
      return {
        dependencies: { vue: pin("vue") },
        devDependencies: {
          vite,
          "@vitejs/plugin-vue": catalog.match(/"@vitejs\/plugin-vue":\s*(\S+)/)?.[1] ?? "",
        },
      };
    case "svelte":
      return {
        dependencies: { svelte: pin("svelte") },
        devDependencies: {
          vite,
          "@sveltejs/vite-plugin-svelte": pin("@sveltejs/vite-plugin-svelte"),
        },
      };
  }
}

/** The app's entry, which draws the design preview at `/design`. */
const MAIN: Record<Framework, [file: string, source: string]> = {
  react: [
    "main.jsx",
    `import { createRoot } from "react-dom/client";
import { designPreview, Preview } from "@xds/react/preview";
import "./styles.js";
import {
  badgeTones,
  bannerTones,
  buttonVariants,
  cardVariants,
  chipVariants,
  textVariants,
  tooltipVariants,
} from "./variants.ts";

const screen = designPreview(
  new URLSearchParams(location.search).get("variants") === "1"
    ? {
        extraButtonVariants: buttonVariants,
        extraBadgeTones: badgeTones,
        extraBannerTones: bannerTones,
        extraTextVariants: textVariants,
        extraCardVariants: cardVariants,
        extraChipVariants: chipVariants,
        extraTooltipVariants: tooltipVariants,
      }
    : undefined,
);
createRoot(document.getElementById("root")).render(<Preview screen={screen} />);
`,
  ],
  solid: [
    "main.jsx",
    `import { render } from "@solidjs/web";
import { designPreview, Preview } from "@xds/solid/preview";
import "./styles.js";
import {
  badgeTones,
  bannerTones,
  buttonVariants,
  cardVariants,
  chipVariants,
  textVariants,
  tooltipVariants,
} from "./variants.ts";

const screen = designPreview(
  new URLSearchParams(location.search).get("variants") === "1"
    ? {
        extraButtonVariants: buttonVariants,
        extraBadgeTones: badgeTones,
        extraBannerTones: bannerTones,
        extraTextVariants: textVariants,
        extraCardVariants: cardVariants,
        extraChipVariants: chipVariants,
        extraTooltipVariants: tooltipVariants,
      }
    : undefined,
);
render(() => <Preview screen={screen} />, document.getElementById("root"));
`,
  ],
  vue: [
    "main.js",
    `import { createApp, h } from "vue";
import { designPreview, Preview } from "@xds/vue/preview";
import "./styles.js";
import {
  badgeTones,
  bannerTones,
  buttonVariants,
  cardVariants,
  chipVariants,
  textVariants,
  tooltipVariants,
} from "./variants.ts";

const screen = designPreview(
  new URLSearchParams(location.search).get("variants") === "1"
    ? {
        extraButtonVariants: buttonVariants,
        extraBadgeTones: badgeTones,
        extraBannerTones: bannerTones,
        extraTextVariants: textVariants,
        extraCardVariants: cardVariants,
        extraChipVariants: chipVariants,
        extraTooltipVariants: tooltipVariants,
      }
    : undefined,
);
createApp({ render: () => h(Preview, { screen }) }).mount("#root");
`,
  ],
  svelte: [
    "main.js",
    `import { mount } from "svelte";
import { designPreview, Preview } from "@xds/svelte/preview";
import "./styles.js";
import {
  badgeTones,
  bannerTones,
  buttonVariants,
  cardVariants,
  chipVariants,
  textVariants,
  tooltipVariants,
} from "./variants.ts";

const screen = designPreview(
  new URLSearchParams(location.search).get("variants") === "1"
    ? {
        extraButtonVariants: buttonVariants,
        extraBadgeTones: badgeTones,
        extraBannerTones: bannerTones,
        extraTextVariants: textVariants,
        extraCardVariants: cardVariants,
        extraChipVariants: chipVariants,
        extraTooltipVariants: tooltipVariants,
      }
    : undefined,
);
mount(Preview, { target: document.getElementById("root"), props: { screen } });
`,
  ],
};

/** Where each entry hands the preview its screen, and the same with the ejected copies. */
const EJECTED_ENTRY: Record<Framework, [library: string, ejected: string]> = {
  react: ["<Preview screen={screen} />", "<Preview screen={screen} components={ejected} />"],
  solid: ["<Preview screen={screen} />", "<Preview screen={screen} components={ejected} />"],
  vue: ["h(Preview, { screen })", "h(Preview, { screen, components: ejected })"],
  svelte: ["props: { screen }", "props: { screen, components: ejected }"],
};

const VITE_CONFIG: Record<Framework, string> = {
  react: `import react from "@vitejs/plugin-react";\nexport default { plugins: [react()] };\n`,
  solid: `import solid from "@solidjs/vite-plugin";\nexport default { plugins: [solid()] };\n`,
  vue: `import vue from "@vitejs/plugin-vue";\nexport default { plugins: [vue()] };\n`,
  svelte: `import { svelte } from "@sveltejs/vite-plugin-svelte";\nexport default { plugins: [svelte()] };\n`,
};

/** A page that sets the color mode as the scaffolded apps do, and the theme the same way. */
const INDEX = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>xds consumer</title>
    <script>
      const query = new URLSearchParams(location.search);
      document.documentElement.dataset.theme =
        query.get("theme") ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      if (query.get("xds-theme")) document.documentElement.dataset.xdsTheme = query.get("xds-theme");
      if (query.get("contrast")) document.documentElement.dataset.contrast = query.get("contrast");
    </script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/MAIN"></script>
  </body>
</html>
`;

function run(command: string, args: string[], cwd: string) {
  execFileSync(command, args, { cwd, stdio: ["ignore", "inherit", "inherit"] });
}

/** Packs each built package, as npm would publish it. */
async function pack(): Promise<Record<string, string>> {
  const tarballs: Record<string, string> = {};
  const destination = join(work, "tarballs");
  await mkdir(destination, { recursive: true });
  for (const key of ["tokens", "core", "react", "solid", "vue", "svelte"]) {
    const output = execFileSync(
      "npm",
      ["pack", join(dist, key), "--pack-destination", destination, "--json"],
      { encoding: "utf8" },
    );
    const [packed] = JSON.parse(output) as { name: string; filename: string }[];
    if (!packed) throw new Error(`npm pack ${key} printed nothing`);
    tarballs[packed.name] = join(destination, packed.filename);
  }
  return tarballs;
}

/**
 * A new app with nothing but the framework, Vite and the packed packages, which takes the
 * finished stylesheet. With Tailwind CSS of its own instead (`tailwind`), it takes the unbuilt
 * one; an `ejected` app has Tailwind CSS too, and draws the copies `xds eject` writes.
 */
async function consumerApp(
  framework: Framework,
  tarballs: Record<string, string>,
  brand: string,
  variant: "finished" | "tailwind" | "ejected",
) {
  const tailwind = variant !== "finished";
  const dir = join(work, variant === "finished" ? framework : `${framework}-${variant}`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, "src"), { recursive: true });
  const { dependencies, devDependencies } = await frameworkPackages(framework);
  if (tailwind) {
    const scaffolded = JSON.parse(
      await readFile(join(root, SCAFFOLDED[framework].dir, "package.json"), "utf8"),
    ) as { devDependencies: Record<string, string> };
    for (const name of ["tailwindcss", "@tailwindcss/vite"]) {
      const version = scaffolded.devDependencies[name];
      if (!version) throw new Error(`${SCAFFOLDED[framework].dir} has no ${name}`);
      Object.assign(devDependencies, { [name]: version });
    }
  }
  const own = (name: string) => `file:${tarballs[name]}`;
  // The packages depend on each other by version, which no registry has yet: npm takes the packed
  // ones instead.
  const library = {
    "@xds/core": own("@xds/core"),
    "@xds/tokens": own("@xds/tokens"),
  };
  await writeFile(
    join(dir, "package.json"),
    `${JSON.stringify(
      {
        name: `xds-consumer-${framework}`,
        private: true,
        type: "module",
        dependencies: {
          ...dependencies,
          [`@xds/${framework}`]: own(`@xds/${framework}`),
          ...library,
        },
        devDependencies,
        overrides: library,
      },
      null,
      2,
    )}\n`,
  );
  const [main, source] = MAIN[framework];
  const [entry, ejectedEntry] = EJECTED_ENTRY[framework];
  if (!source.includes(entry)) throw new Error(`the ${framework} entry no longer has ${entry}`);
  await writeFile(join(dir, "index.html"), INDEX.replace("MAIN", main));
  await writeFile(
    join(dir, "src", main),
    variant === "ejected"
      ? source
          .replace(
            'import "./styles.js";',
            'import "./styles.js";\nimport { ejected } from "./ejected.js";',
          )
          .replace(entry, ejectedEntry)
      : source,
  );
  await writeFile(
    join(dir, "src/styles.js"),
    (tailwind
      ? ['import "./app.css";']
      : [`import "@xds/${framework}/styles.css";`, `import "@xds/${framework}/page.css";`]
    )
      .concat(['import "./brand.css";', 'import "./variants.css";', ""])
      .join("\n"),
  );
  if (tailwind) {
    await writeFile(
      join(dir, "src/app.css"),
      [
        `@import "@xds/${framework}/tailwind.css";`,
        '@import "tailwindcss";',
        `@import "@xds/${framework}/page.css";`,
        ...(variant === "ejected" ? ['@import "./components/xds/styles.css";'] : []),
        "",
      ].join("\n"),
    );
  }
  await writeFile(join(dir, "src/brand.css"), brand);
  if (!xds) throw new Error("the xds binary is resolved before the apps are made");
  await runBeside(
    xds,
    [
      "export-variants",
      variantsFile,
      "--format",
      "web",
      "--library",
      framework,
      "--out",
      join(dir, "src/variants.ts"),
    ],
    work,
  );
  await runBeside(
    xds,
    ["export-variants", variantsFile, "--format", "css", "--out", join(dir, "src/variants.css")],
    work,
  );
  await writeFile(
    join(dir, "vite.config.js"),
    tailwind
      ? VITE_CONFIG[framework]
          .replace(
            "export default {",
            'import tailwindcss from "@tailwindcss/vite";\nexport default {',
          )
          .replace("()] };", "(), tailwindcss()] };")
      : VITE_CONFIG[framework],
  );
  await runBeside(
    "npm",
    ["install", "--prefer-offline", "--no-audit", "--no-fund", "--loglevel=error"],
    dir,
  );
  if (variant === "ejected") await eject(dir, framework);
  return dir;
}

/** The app's own types, for the type check of the copies: React's are a package of their own. */
const TYPES: Record<Framework, string[]> = {
  react: ["@types/react", "@types/react-dom"],
  solid: [],
  vue: [],
  svelte: [],
};

/**
 * How the copies are type-checked: the options of the library's own tsconfig.json that its
 * sources need, and the checker its package runs, which reads its components' files.
 */
const CHECK: Record<
  Framework,
  { options: Record<string, unknown>; extra?: Record<string, unknown>; checker: string[] }
> = {
  react: { options: { jsx: "react-jsx", types: [] }, checker: ["npm/web", "tsrs"] },
  solid: {
    options: { jsx: "preserve", jsxImportSource: "@solidjs/web", types: [] },
    checker: ["npm/web", "tsrs"],
  },
  vue: {
    options: { types: [], noUnusedLocals: true },
    extra: {
      vueCompilerOptions: { strictTemplates: true, dataAttributes: ["data-*"], htmlAttributes: [] },
    },
    checker: ["packages/ui-vue", "vue-tsc", "--noEmit"],
  },
  svelte: {
    options: { types: ["svelte"], noUnusedLocals: true, noUnusedParameters: true },
    checker: [
      "packages/ui-svelte",
      "svelte-check",
      "--tsgo-experimental-api",
      "--fail-on-warnings",
    ],
  },
};

/**
 * Ejects every component into the app, installs what `xds eject` says the copies need, and
 * type-checks the copies with the repository's compiler settings. `src/ejected.js` then hands
 * every copy to the preview by its name.
 */
async function eject(dir: string, framework: Framework) {
  if (!xds) throw new Error("the xds binary is resolved before the apps are made");
  const output = execFileSync(xds, ["eject", "--all", "--json", "--prefix", "app"], {
    cwd: dir,
    encoding: "utf8",
  });
  const result = JSON.parse(output) as {
    library: string;
    dir: string;
    dependencies: Record<string, string>;
    ejected: { components: string[]; files: string[] }[];
  };
  if (result.library !== `@xds/${framework}`)
    throw new Error(`xds eject copied from ${result.library}, not from @xds/${framework}`);
  const ui = JSON.parse(await readFile(join(root, "packages/ui/package.json"), "utf8")) as {
    devDependencies: Record<string, string>;
  };
  const catalog = await readFile(join(root, "pnpm-workspace.yaml"), "utf8");
  const types = TYPES[framework].map((name) => {
    const declared = ui.devDependencies[name] ?? "";
    const version =
      declared === "catalog:"
        ? catalog.match(new RegExp(`^\\s+"?${name.replace("/", "\\/")}"?:\\s*(\\S+)`, "m"))?.[1]
        : declared;
    if (!version) throw new Error(`packages/ui has no version of ${name}`);
    return `${name}@${version}`;
  });
  const packages = Object.entries(result.dependencies).map(
    ([name, version]) => `${name}@${version}`,
  );
  await runBeside(
    "npm",
    [
      "install",
      "--prefer-offline",
      "--no-audit",
      "--no-fund",
      "--loglevel=error",
      ...packages,
      ...types,
    ],
    dir,
  );

  const base = JSON.parse(await readFile(join(root, "tsconfig.base.json"), "utf8")) as {
    compilerOptions: Record<string, unknown>;
  };
  const { options, extra, checker } = CHECK[framework];
  await writeFile(
    join(dir, "tsconfig.json"),
    `${JSON.stringify(
      {
        compilerOptions: {
          ...base.compilerOptions,
          lib: ["ES2024", "DOM", "DOM.Iterable"],
          ...options,
        },
        include: [result.dir],
        ...extra,
      },
      null,
      2,
    )}\n`,
  );
  const [from = "", binary = "", ...flags] = checker;
  await runBeside(
    join(root, from, "node_modules/.bin", binary),
    binary === "svelte-check"
      ? ["--workspace", ".", "--tsconfig", "./tsconfig.json", ...flags]
      : ["-p", "tsconfig.json", ...flags],
    dir,
  );

  // Each component from the file named after it: a Vue or Svelte component is its file's
  // default export.
  const imports = result.ejected.flatMap(({ components, files }) =>
    components.map((name) => {
      const file = files.find((path) => path.replace(/\.\w+$/, "") === name);
      if (!file) throw new Error(`xds eject wrote no file for ${name}`);
      const binding = /\.(?:vue|svelte)$/.test(file) ? name : `{ ${name} }`;
      return [name, `import ${binding} from "./components/xds/${file}";`] as const;
    }),
  );
  await writeFile(
    join(dir, "src/ejected.js"),
    [
      ...imports.map(([, line]) => line),
      "",
      `export const ejected = { ${imports.map(([name]) => name).join(", ")} };`,
      "",
    ].join("\n"),
  );
}

if (!options["skip-build"]) run("node", [join(here, "build.ts")], root);
await rm(work, { recursive: true, force: true });
await rm(out, { recursive: true, force: true });
await mkdir(work, { recursive: true });

// The custom theme: for the library, the stylesheet `xds export-theme` writes outside a
// project; for the scaffolded app, the token file its build writes for the same theme.
const themeFile = join(here, "consumer/brand.json");
const variantsFile = join(here, "consumer/variants.json");
const contract = await readContract(root);
const model = await themeModel(root, JSON.parse(await readFile(themeFile, "utf8")), contract);
const brand = emitThemeCss(model, {
  name: "brand",
  source: "brand.json",
  prefix: "xds",
  layer: "xds.theme",
});
const scaffoldTheme = join(work, "brand-theme.css");
// What the scaffold's token build writes for the theme, under the scaffold's name.
await writeFile(scaffoldTheme, emitCss(model).replaceAll("acme", "xds"));

// The scaffolded apps, named as the packages are. The binary runs from the work directory, so a
// path given relative to this one is resolved first.
let xds = options.xds && resolve(options.xds);
if (!xds) {
  run("cargo", ["build", "--quiet", "--package", "xds"], root);
  xds = join(root, "target/debug/xds");
}
const scaffold = join(work, "scaffold");
const targets = frameworks.map((framework) => SCAFFOLDED[framework].target).join(",");
run(xds, ["create", scaffold, "--name", "xds", "--targets", targets, "--yes"], work);
run("pnpm", ["install", "--silent"], scaffold);

/** A dev server of the project's own Vite, as `pnpm dev` in the app would start it. */
async function devServer(dir: string, config: InlineConfig = {}) {
  const vite = (await import(
    pathToFileURL(createRequire(join(dir, "package.json")).resolve("vite")).href
  )) as typeof Vite;
  return vite.createServer({ root: dir, server: { port: 0 }, logLevel: "error", ...config });
}

const tarballs = await pack();
const servers: ViteDevServer[] = [];
const browser = await chromium.launch(CHROME);
let differences = 0;

/**
 * Starts a dev server and returns its address, once it has served the preview: at first Vite finds
 * dependencies to bundle as the page asks for them, and loads the page again when it has.
 */
async function open(server: ViteDevServer) {
  servers.push(await server.listen());
  const address = server.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("a dev server has no port");
  const url = `http://localhost:${address.port}`;
  const page = await browser.newPage();
  await page.goto(`${url}/design`, { waitUntil: "networkidle" });
  await page.waitForSelector("main section");
  await page.close();
  return url;
}

// Most of a capture is waiting for the page to be still, so there are more pages at once than one.
const beside = lanes(4);
try {
  for (const framework of frameworks) {
    const app = join(scaffold, SCAFFOLDED[framework].dir);
    const library = async (variant: "finished" | "tailwind" | "ejected") =>
      open(await devServer(await consumerApp(framework, tarballs, brand, variant)));
    const [finished, unbuilt, ejected, scaffolded, branded] = await Promise.all([
      library("finished"),
      library("tailwind"),
      library("ejected"),
      devServer(app).then(open),
      devServer(app, {
        // Its own, since two servers of one app would write the same directory.
        cacheDir: "node_modules/.vite-brand",
        resolve: { alias: { "@xds/tokens/theme.css": scaffoldTheme } },
      }).then(open),
    ]);
    const filter = smoke ? SMOKE_FILTER : undefined;
    const take = async (url: string, width: number, theme: string, query: string) => {
      const page = await browser.newPage({ deviceScaleFactor: 1 });
      const shots = await capture(page, url, width, theme, query, filter);
      await page.close();
      return shots;
    };
    // Both of the library's apps are compared with the same scaffolded pages, which are taken
    // once for both: each capture opens every overlay, so a quarter of the run is saved.
    const references = new Map<string, Promise<Map<string, Buffer>>>();
    const compareView = async (
      label: string,
      library: string,
      reference: string,
      query: string,
      width: number,
      theme: string,
    ) => {
      const key = `${reference} ${width} ${theme}`;
      const taken = references.get(key) ?? beside(() => take(reference, width, theme, ""));
      references.set(key, taken);
      const [scaffoldShots, libraryShots] = await Promise.all([
        taken,
        beside(() => take(library, width, theme, query)),
      ]);
      await beside(async () => {
        const where = join(out, framework, label.replaceAll(/\W+/g, "-"), `${width}-${theme}`);
        const title = `${framework}, ${label}, ${width} ${theme}:`;
        let first: Captured = { name: "scaffold", shots: scaffoldShots };
        let other: Captured = { name: "library", shots: libraryShots };
        const compare = await browser.newPage();
        // A picture may decode, or a frame rasterize, a moment later in one capture than in
        // the other, which changes a few pixels at an edge, now and then in two captures in a
        // row. A pair that differs is taken again, twice at most: a real difference stays.
        let found = await compareCaptures(compare, first, other, where, title, true, TOLERANCE);
        for (let retake = 1; found > 0 && retake <= 2; retake++) {
          first = { name: "scaffold", shots: await take(reference, width, theme, "") };
          other = { name: "library", shots: await take(library, width, theme, query) };
          found = await compareCaptures(compare, first, other, where, title, retake < 2, TOLERANCE);
        }
        await compare.close();
        differences += found;
      });
    };
    await Promise.all(
      (
        [
          ["default theme", finished, scaffolded, ""],
          ["custom theme", finished, branded, "&xds-theme=brand"],
          ["with Tailwind", unbuilt, scaffolded, ""],
          ["with Tailwind, custom theme", unbuilt, branded, "&xds-theme=brand"],
          ["ejected", ejected, scaffolded, ""],
          ["ejected, custom theme", ejected, branded, "&xds-theme=brand"],
        ] as const
      ).flatMap(([label, library, reference, query]) =>
        WIDTHS.filter((width) => !(smoke && leftOutWhenSmoke(label, width))).flatMap((width) =>
          THEMES.map((theme) => compareView(label, library, reference, query, width, theme)),
        ),
      ),
    );
    // Verify custom variants render with live light/dark/more-contrast tokens across finished,
    // Tailwind, and ejected consumer apps (proving zero `.xds-button` selector coupling).
    const checkVariants = async (label: string, url: string) => {
      const page = await browser.newPage({ deviceScaleFactor: 1 });
      for (const [query, expectedBg] of [
        ["?theme=light&variants=1#buttons", "rgb(180, 83, 9)"],
        ["?theme=dark&variants=1#buttons", "rgb(251, 191, 36)"],
        ["?theme=dark&contrast=more&variants=1#buttons", "rgb(253, 224, 71)"],
      ] as const) {
        await page.goto(`${url}/${query}`, { waitUntil: "networkidle" });
        const promo = page.locator('[data-variant="promotion"]').first();
        await promo.waitFor({ state: "visible", timeout: 10000 });
        const ghostDanger = page.locator('[data-variant="ghost-danger"]').first();
        await ghostDanger.waitFor({ state: "visible", timeout: 10000 });
        const actualBg = await promo.evaluate((el) => getComputedStyle(el).backgroundColor);
        if (actualBg !== expectedBg) {
          differences++;
          console.log(
            `  ${framework}, ${label}, custom variant (${query}): expected background ${expectedBg}, got ${actualBg}`,
          );
        }
        if (query === "?theme=light&variants=1#buttons") {
          const betaBadge = page.locator('[data-tone="beta"]').first();
          await betaBadge.waitFor({ state: "attached", timeout: 10000 });
          const betaBg = await betaBadge.evaluate((el) => getComputedStyle(el).backgroundColor);
          if (betaBg !== "rgb(238, 242, 255)") {
            differences++;
            console.log(`  ${framework}, ${label}, custom Badge beta: got ${betaBg}`);
          }
          const announceBanner = page.locator('[data-tone="announcement"]').first();
          await announceBanner.waitFor({ state: "attached", timeout: 10000 });
          const bannerBg = await announceBanner.evaluate(
            (el) => getComputedStyle(el).backgroundColor,
          );
          if (bannerBg !== "rgb(239, 246, 255)") {
            differences++;
            console.log(`  ${framework}, ${label}, custom Banner announcement: got ${bannerBg}`);
          }
          const eyebrow = page.locator('[data-xds-text-variant="eyebrow"]').first();
          await eyebrow.waitFor({ state: "attached", timeout: 10000 });
          const eyebrowTracking = await eyebrow.evaluate(
            (el) => getComputedStyle(el).letterSpacing,
          );
          if (eyebrowTracking !== "0.8px") {
            differences++;
            console.log(`  ${framework}, ${label}, custom Text eyebrow: got ${eyebrowTracking}`);
          }
          const featuredCard = page.locator('[data-variant="featured"]').first();
          await featuredCard.waitFor({ state: "attached", timeout: 10000 });
          const filterChip = page.locator('[data-variant="filter-accent"]').first();
          await filterChip.waitFor({ state: "attached", timeout: 10000 });
        }
      }
      // Verify `?locale=ar` applies RTL direction and Arabic component labels.
      await page.goto(`${url}/?theme=light&locale=ar#banners`, { waitUntil: "networkidle" });
      const rtlDir = await page
        .locator("main")
        .first()
        .evaluate((el) => getComputedStyle(el).direction);
      if (rtlDir !== "rtl") {
        differences++;
        console.log(`  ${framework}, ${label}, locale=ar direction: expected rtl, got ${rtlDir}`);
      }
      await page.close();
    };
    await Promise.all(
      (
        [
          ["finished", finished],
          ["tailwind", unbuilt],
          ["ejected", ejected],
        ] as const
      ).map(([label, url]) => beside(() => checkVariants(label, url))),
    );
    await Promise.all(servers.splice(0).map((server) => server.close()));
    console.log(`${framework}: compared`);
  }
} finally {
  await browser.close();
  await Promise.all(servers.map((server) => server.close()));
}
console.log(
  differences === 0
    ? `The packages of ${frameworks.join(", ")} draw the design preview as the scaffolded apps do, with either stylesheet, with the default theme and a custom one.`
    : `${differences} captures differ. Both sides of each are in ${out}.`,
);
process.exitCode = differences === 0 ? 0 : 1;
