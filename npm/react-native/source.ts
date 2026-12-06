import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { compile } from "./build.ts";

/**
 * A reference from the scaffold's sources, before the package's React Compiler and packaging
 * steps. Compiling in the scaffold resolves optional Expo types there; the bare app receives
 * JavaScript and declarations and still installs only the library's required peers.
 */
export async function sourceLibrary(project: string, out: string): Promise<void> {
  await rm(out, { recursive: true, force: true });
  const work = `${out}-build`;
  await rm(work, { recursive: true, force: true });
  compile(join(project, "packages/ui-native"), join(work, "ui"), "preserve");
  compile(join(project, "packages/tokens"), join(work, "tokens"));
  await mkdir(out, { recursive: true });
  await cp(join(work, "ui/src"), out, { recursive: true });
  await cp(join(work, "tokens/src"), join(out, "tokens"), { recursive: true });
  for (const entry of await readdir(out, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    if (!/\.(jsx?|d\.ts)$/.test(path)) continue;
    const original = await readFile(path, "utf8");
    const tokens = relative(dirname(path), join(out, "tokens/index.js")).replaceAll("\\", "/");
    const tokensIcons = relative(dirname(path), join(out, "tokens/generated/icons.js")).replaceAll(
      "\\",
      "/",
    );
    const tokensIconsAll = relative(
      dirname(path),
      join(out, "tokens/generated/icons-all.js"),
    ).replaceAll("\\", "/");
    const rel = (p: string) => JSON.stringify(p.startsWith(".") ? p : `./${p}`);
    const text = original
      .replaceAll('"@xds/tokens/icons-all"', rel(tokensIconsAll))
      .replaceAll('"@xds/tokens/icons"', rel(tokensIcons))
      .replaceAll('"@xds/tokens"', rel(tokens))
      // JSX remains for the app's own Metro preset, while declarations must name those files.
      .replace(/((?:from|import\()\s*"\.{1,2}\/[^"\n]+)\.tsx"/g, '$1.jsx"')
      .replace(/((?:from|import\()\s*"\.{1,2}\/[^"\n]+)\.ts"/g, '$1.js"');
    if (
      /(?:from\s+|(?:import|require)\s*\()["']@xds\/(?:ui-native|react-native|tokens)/.test(text)
    ) {
      throw new Error(`${path} still imports a library instead of the reference sources`);
    }
    await writeFile(path, text);
  }
  await rm(work, { recursive: true, force: true });
}

const PARTS: Record<string, string> = {
  "": "index.js",
  "/icons": "icons.js",
  "/base": "base.js",
  "/glass": "glassScene.js",
  "/glass-preview": "glassPreview.js",
  "/scheme": "scheme.js",
  "/tokens": "tokens/index.js",
  "/tokens/icons": "tokens/generated/icons.js",
  "/tokens/icons-all": "tokens/generated/icons-all.js",
};

/** Preview imports point at the independent source reference, never at the installed package. */
export function sourceImports(text: string, file: string, source: string): string {
  if (/["']@xds\/react-native(?:\/[^"'\n]*)?["']/.test(text)) {
    throw new Error(`${file} imports the published package in a source preview`);
  }
  return text.replace(
    /["']@xds\/(ui-native|tokens)([^"'\n]*)["']/g,
    (_, name: string, part: string) => {
      const target = name === "tokens" ? PARTS[`/tokens${part}`] : PARTS[part];
      if (!target) {
        throw new Error(`${file}: no source reference for @xds/${name}${part}`);
      }
      const path = relative(dirname(file), join(source, target)).replaceAll("\\", "/");
      return JSON.stringify(path.startsWith(".") ? path : `./${path}`);
    },
  );
}
