import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { checkContrast } from "./contrast.ts";
import {
  INPUT_MODES,
  isRecord,
  loadModel,
  MODES,
  type Model,
  type ThemeOverrides,
  type TokenOverrides,
  TokenError,
} from "./model.ts";
import { listThemes } from "./themes.ts";

export type Contract = {
  version: string;
  colors: Record<string, string>;
  sizes: Record<string, string>;
  values: Record<string, string>;
  deprecated?: Record<string, string>;
};

export function themeContract(model: Model, version: string): Contract {
  const deprecated: Record<string, string> = {};
  for (const { path, deprecated: note } of model.colors) {
    if (note !== undefined) deprecated[`color.${path.join(".")}`] = note === true ? "" : note;
  }
  for (const { path, deprecated: note } of model.sizes) {
    if (note !== undefined) deprecated[`size.${path.join(".")}`] = note === true ? "" : note;
  }
  for (const { path, deprecated: note } of model.values) {
    if (note !== undefined) deprecated[path.join(".")] = note === true ? "" : note;
  }
  return {
    version,
    colors: Object.fromEntries(
      model.colors.map(({ path }) => [`color.${path.join(".")}`, "color"]),
    ),
    sizes: Object.fromEntries(
      model.sizes.map(({ path }) => [`size.${path.join(".")}`, "dimension"]),
    ),
    values: Object.fromEntries(model.values.map(({ path, value }) => [path.join("."), value.kind])),
    ...(Object.keys(deprecated).length > 0 ? { deprecated } : {}),
  };
}

const SECTIONS = ["values", ...MODES, ...INPUT_MODES] as const;

function object(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new TokenError(`${label} must be an object`);
  return value;
}

function knownKeys(values: object, allowed: string[], label: string) {
  for (const key of Object.keys(values)) {
    if (!allowed.includes(key)) throw new TokenError(`${label}: unknown key "${key}"`);
  }
}

function overrides(file: Record<string, unknown>, contract: Contract) {
  knownKeys(file, ["version", "preset", ...SECTIONS, REACT_NATIVE], "theme");
  reactNativeFonts(file);
  if (file.version !== contract.version) {
    throw new TokenError(`theme.version must match the contract version "${contract.version}"`);
  }
  const sections: ThemeOverrides = {};
  for (const section of SECTIONS) {
    const paths =
      section === "values"
        ? contract.values
        : section === "pointer" || section === "touch"
          ? contract.sizes
          : contract.colors;
    const values = Object.hasOwn(file, section) ? object(file[section], section) : {};
    const changes: TokenOverrides = {};
    for (const [key, value] of Object.entries(values)) {
      const type = Object.hasOwn(paths, key) ? paths[key] : undefined;
      if (type === undefined) throw new TokenError(`${section}: unknown key "${key}"`);
      changes[key] = { $type: type, $value: value };
    }
    if (file.preset === undefined) {
      for (const path of Object.keys(paths)) {
        if (!Object.hasOwn(values, path))
          throw new TokenError(`full theme is missing ${section}.${path}`);
      }
    }
    sections[section] = changes;
  }
  return sections;
}

/**
 * The section of a theme file that only React Native reads. Its `fonts` are what the app gives
 * the theme provider's `fonts`: the names the app loaded its font files under, which no token can
 * hold. A token's `font.family.sans` names families, as CSS, GPUI and Flutter find them by name;
 * React Native finds a font only by the name it was loaded under, and a font loaded a file at a
 * time, as `expo-font` loads it, is a family of its own per weight. So the names are not tokens
 * the contract lists for every client, and `xds export-theme --format react-native` writes them
 * beside the theme rather than into it, where the provider's `fonts` keep working as they do.
 */
const REACT_NATIVE = "react-native";

/** The weights of the type roles, by the names React Native's `fonts` gives them. */
const FONT_WEIGHTS = ["regular", "medium", "semibold", "bold"] as const;

export type ReactNativeFonts =
  | string
  | ({ regular: string } & Partial<Record<(typeof FONT_WEIGHTS)[number], string>>);

/** The `fonts` of a theme file's React Native section, checked, if it has one. */
export function reactNativeFonts(input: unknown): ReactNativeFonts | undefined {
  const file = object(input, "theme");
  if (!Object.hasOwn(file, REACT_NATIVE)) return undefined;
  const section = object(file[REACT_NATIVE], REACT_NATIVE);
  knownKeys(section, ["fonts"], REACT_NATIVE);
  if (!Object.hasOwn(section, "fonts")) return undefined;
  const fonts = section.fonts;
  const name = (value: unknown, label: string) => {
    if (typeof value !== "string" || value.trim() === "")
      throw new TokenError(`${label} must be the name a font was loaded under`);
    return value;
  };
  if (typeof fonts === "string") return name(fonts, `${REACT_NATIVE}.fonts`);
  const weights = object(fonts, `${REACT_NATIVE}.fonts`);
  knownKeys(weights, [...FONT_WEIGHTS], `${REACT_NATIVE}.fonts`);
  // A weight left out is drawn in `regular`, so `regular` is the one a theme must name.
  if (!Object.hasOwn(weights, "regular"))
    throw new TokenError(`${REACT_NATIVE}.fonts must name the regular face`);
  const checked: Record<string, string> = {};
  for (const weight of FONT_WEIGHTS) {
    if (Object.hasOwn(weights, weight))
      checked[weight] = name(weights[weight], `${REACT_NATIVE}.fonts.${weight}`);
  }
  return checked as ReactNativeFonts;
}

/**
 * The tokens a theme file that names a preset (or is a full theme) sets, by section: what
 * `xds create --theme-file` writes into the project's token files.
 */
export function themeOverrides(input: unknown, contract: Contract): ThemeOverrides {
  return overrides(object(input, "theme"), contract);
}

/** A generated palette file uses the same accent and neutral steps as a built-in preset. */
function rampOverrides(
  file: Record<string, unknown>,
  reference: { accent: object; neutral: object },
) {
  knownKeys(file, ["$description", "palette"], "theme");
  const palette = object(file.palette, "palette");
  knownKeys(palette, ["accent", "neutral"], "palette");
  const values: TokenOverrides = {};
  for (const ramp of ["accent", "neutral"] as const) {
    const steps = object(palette[ramp], `palette.${ramp}`);
    knownKeys(steps, Object.keys(reference[ramp]), `palette.${ramp}`);
    for (const key of Object.keys(reference[ramp])) {
      const path = `palette.${ramp}.${key}`;
      const token = object(steps[key], path);
      knownKeys(token, ["$value", "$type", "$description"], path);
      if (token.$type !== undefined && token.$type !== "color")
        throw new TokenError(`${path} must be a color`);
      if (!Object.hasOwn(token, "$value")) throw new TokenError(`${path} needs a $value`);
      values[path] = { $type: "color", $value: token.$value };
    }
  }
  return values;
}

export async function readContract(root: string, cliVersion?: string): Promise<Contract> {
  const path = join(root, "design/theme-contract.json");
  const model = await loadModel(join(root, "design/tokens"));
  if (!existsSync(path) && cliVersion) {
    const config = object(
      JSON.parse(await readFile(join(root, "design/build.json"), "utf8")),
      "design/build.json",
    );
    if (!config.contractVersion && !existsSync(join(root, "template.json")))
      return themeContract(model, cliVersion);
    throw new TokenError(`${path} is missing; run mise run tokens`);
  }
  const data = object(JSON.parse(await readFile(path, "utf8")), path);
  if (typeof data.version !== "string" || !data.version)
    throw new TokenError(`${path} needs a version`);
  if (cliVersion && data.version !== cliVersion) {
    throw new TokenError(
      `this project's contract requires xds ${data.version}; the checker is ${cliVersion}`,
    );
  }
  const expected = themeContract(model, data.version);
  if (!isDeepStrictEqual(data, expected))
    throw new TokenError(`${path} differs from the tokens; run mise run tokens`);
  return expected;
}

/** The tokens a theme file gives: a preset with its overrides laid over, or a palette. */
export async function themeModel(root: string, input: unknown, contract: Contract): Promise<Model> {
  const file = object(input, "theme");
  const presets = await listThemes(root);
  const tokens = join(root, "design/tokens");
  if (Object.hasOwn(file, "palette")) {
    const reference = presets.find(({ name }) => name === "indigo");
    if (!reference) throw new TokenError("the indigo reference preset is missing");
    return loadModel(tokens, undefined, { values: rampOverrides(file, reference.palette) });
  }
  const preset = file.preset === undefined ? "indigo" : file.preset;
  if (!presets.some(({ name }) => name === preset) || typeof preset !== "string") {
    throw new TokenError(`unknown preset; choose ${presets.map(({ name }) => name).join(", ")}`);
  }
  const theme = join(root, "design/themes", `${preset}.json`);
  return loadModel(tokens, theme, overrides(file, contract));
}

/** Warnings for overrides targeting tokens that the contract marks deprecated. */
export function deprecationWarnings(input: unknown, contract: Contract): string[] {
  if (!contract.deprecated || !isRecord(input)) return [];
  const warnings: string[] = [];
  for (const section of SECTIONS) {
    const entries = input[section];
    if (!isRecord(entries)) continue;
    for (const key of Object.keys(entries)) {
      if (!Object.hasOwn(contract.deprecated, key)) continue;
      const note = contract.deprecated[key];
      warnings.push(
        note ? `${section}.${key} is deprecated: ${note}` : `${section}.${key} is deprecated`,
      );
    }
  }
  return warnings;
}

export async function checkTheme(root: string, input: unknown, contract: Contract) {
  const failures = checkContrast(await themeModel(root, input, contract));
  const warnings = deprecationWarnings(input, contract);
  return {
    version: contract.version,
    ok: failures.length === 0,
    failures,
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}

type Group = Record<string, unknown>;

/**
 * The token files a section's tokens are looked for in, and written to: the first. A color both
 * modes share is in base.json, and a mode's file, which the build lays over it, takes a change
 * to it for that mode.
 */
const TOKEN_FILES = {
  light: ["color.light.json", "base.json"],
  dark: ["color.dark.json", "base.json"],
  pointer: ["size.pointer.json"],
  touch: ["size.touch.json"],
  values: ["base.json"],
} as const;

/** The token at `path` in a token file, if the file defines one there. */
function tokenAt(document: Group, path: string[]): Group | undefined {
  let node: unknown = document;
  for (const key of path) {
    if (!isRecord(node) || !Object.hasOwn(node, key)) return undefined;
    node = node[key];
  }
  return isRecord(node) && Object.hasOwn(node, "$value") ? node : undefined;
}

/**
 * Sets the token's `$value`, given the token it lays over in another file: its description and
 * the rest come along, and the groups on its path are made where the file has none.
 */
function setToken(document: Group, path: string[], value: unknown, over: Group | undefined) {
  let node = document;
  for (const key of path) {
    if (!isRecord(node[key])) node[key] = key === path.at(-1) ? { ...over } : {};
    node = node[key] as Group;
  }
  node.$value = value;
}

/**
 * Writes the tokens a theme file sets into the project's token files, so that the token build
 * gives what the checker checked once palette.json holds the preset's ramps. A palette file sets
 * only the ramps, and writes nothing here. Returns the files that changed.
 */
export async function writeThemeTokens(
  root: string,
  input: unknown,
  contract: Contract,
): Promise<string[]> {
  if (isRecord(input) && Object.hasOwn(input, "palette")) return [];
  const tokens = join(root, "design/tokens");
  const documents = new Map<string, Group>();
  const open = async (name: string) => {
    const known = documents.get(name);
    if (known) return known;
    const document = object(JSON.parse(await readFile(join(tokens, name), "utf8")), name);
    documents.set(name, document);
    return document;
  };
  const changed: string[] = [];
  for (const [section, overrides] of Object.entries(themeOverrides(input, contract))) {
    const [first, ...rest] = TOKEN_FILES[section as keyof typeof TOKEN_FILES];
    for (const [key, { $value }] of Object.entries(overrides ?? {})) {
      const path = key.split(".");
      let held = tokenAt(await open(first), path);
      for (const name of rest) held ??= tokenAt(await open(name), path);
      if (!held) throw new TokenError(`no token file of ${section} holds ${key}`);
      setToken(await open(first), path, $value, held);
      if (!changed.includes(first)) changed.push(first);
    }
  }
  for (const name of changed) {
    await writeFile(join(tokens, name), `${JSON.stringify(documents.get(name), null, 2)}\n`);
  }
  return changed.map((name) => `design/tokens/${name}`);
}
