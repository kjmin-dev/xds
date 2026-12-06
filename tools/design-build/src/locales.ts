// Loads and validates design/locales.json against `labels` in design/components.json so every
// client's generated locale presets stay complete, sorted, and placeholder-safe.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isRecord, TokenError } from "./model.ts";

export type LocaleDirection = "ltr" | "rtl";

export type LocaleEntry = {
  tag: string;
  direction: LocaleDirection;
  labels: Record<string, string>;
};

export type LocaleCatalog = {
  keys: string[];
  entries: LocaleEntry[];
};

const PLACEHOLDER = /\{([a-zA-Z0-9_]+)\}/g;

function placeholdersOf(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)]
    .map((match) => match[1] ?? "")
    .filter(Boolean)
    .toSorted();
}

export function validateLocales(rawLocales: unknown, rawContract: unknown): LocaleCatalog {
  if (!isRecord(rawContract) || !isRecord(rawContract.labels)) {
    throw new TokenError("design/components.json must define a `labels` object");
  }
  const contractLabels: Record<string, string> = {};
  for (const [key, entry] of Object.entries(rawContract.labels)) {
    if (key.startsWith("$")) continue;
    if (!isRecord(entry) || typeof entry.default !== "string" || entry.default.length === 0) {
      throw new TokenError(`design/components.json: labels.${key} must define a non-empty default`);
    }
    contractLabels[key] = entry.default;
  }
  const keys = Object.keys(contractLabels);
  const sortedKeys = keys.toSorted((a, b) => a.localeCompare(b, "en"));
  if (keys.join("\0") !== sortedKeys.join("\0")) {
    throw new TokenError("design/components.json: keep `labels` keys in alphabetical order");
  }

  if (!isRecord(rawLocales) || !isRecord(rawLocales.locales)) {
    throw new TokenError("design/locales.json must define a `locales` object");
  }
  const tags = Object.keys(rawLocales.locales);
  const sortedTags = tags.toSorted((a, b) => a.localeCompare(b, "en"));
  if (tags.join("\0") !== sortedTags.join("\0")) {
    throw new TokenError("design/locales.json: keep `locales` tags in alphabetical order");
  }
  if (!tags.includes("en")) {
    throw new TokenError('design/locales.json must include the "en" base locale');
  }

  const entries: LocaleEntry[] = [];
  for (const tag of tags) {
    const rawEntry = rawLocales.locales[tag];
    if (!isRecord(rawEntry)) {
      throw new TokenError(`design/locales.json: locales.${tag} must be an object`);
    }
    if (rawEntry.direction !== "ltr" && rawEntry.direction !== "rtl") {
      throw new TokenError(`design/locales.json: locales.${tag}.direction must be "ltr" or "rtl"`);
    }
    if (!isRecord(rawEntry.labels)) {
      throw new TokenError(`design/locales.json: locales.${tag}.labels must be an object`);
    }
    const rawLabels = rawEntry.labels;
    const labelKeys = Object.keys(rawLabels);
    const sortedLabelKeys = labelKeys.toSorted((a, b) => a.localeCompare(b, "en"));
    if (labelKeys.join("\0") !== sortedLabelKeys.join("\0")) {
      throw new TokenError(
        `design/locales.json: keep locales.${tag}.labels keys in alphabetical order`,
      );
    }
    const missing = keys.filter((key) => !(key in rawLabels));
    const extra = labelKeys.filter((key) => !(key in contractLabels));
    if (missing.length > 0 || extra.length > 0) {
      throw new TokenError(
        `design/locales.json: locales.${tag}.labels keys mismatch contract (missing: [${missing.join(", ")}], extra: [${extra.join(", ")}])`,
      );
    }

    const labels: Record<string, string> = {};
    for (const key of keys) {
      const value = rawLabels[key];
      if (typeof value !== "string" || value.trim().length === 0) {
        throw new TokenError(
          `design/locales.json: locales.${tag}.labels.${key} must be a non-empty string`,
        );
      }
      const expectedText = contractLabels[key] ?? "";
      if (tag === "en" && value !== expectedText) {
        throw new TokenError(
          `design/locales.json: locales.en.labels.${key} ("${value}") must match design/components.json ("${expectedText}")`,
        );
      }
      const expectedPlaceholders = placeholdersOf(expectedText);
      const actualPlaceholders = placeholdersOf(value);
      if (expectedPlaceholders.join("\0") !== actualPlaceholders.join("\0")) {
        throw new TokenError(
          `design/locales.json: locales.${tag}.labels.${key} placeholders [${actualPlaceholders.join(", ")}] must match [${expectedPlaceholders.join(", ")}]`,
        );
      }
      labels[key] = value;
    }

    entries.push({ tag, direction: rawEntry.direction, labels });
  }

  return { keys, entries };
}

export async function loadLocales(root: string): Promise<LocaleCatalog> {
  const [localesRaw, contractRaw] = await Promise.all([
    readFile(join(root, "design/locales.json"), "utf8"),
    readFile(join(root, "design/components.json"), "utf8"),
  ]);
  return validateLocales(JSON.parse(localesRaw) as unknown, JSON.parse(contractRaw) as unknown);
}
