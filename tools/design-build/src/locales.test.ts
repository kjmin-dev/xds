import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { loadLocales, validateLocales } from "./locales.ts";

const root = join(import.meta.dirname, "../../..");

test("design/locales.json matches design/components.json and validates cleanly", async () => {
  const catalog = await loadLocales(root);
  assert.deepEqual(
    catalog.entries.map((entry) => entry.tag),
    ["ar", "de", "en", "es", "fr", "ja", "ko", "zh-Hans"],
  );
  assert.equal(catalog.entries.find((entry) => entry.tag === "ar")?.direction, "rtl");
  assert.equal(catalog.entries.find((entry) => entry.tag === "ko")?.direction, "ltr");
  const { labels } = JSON.parse(await readFile(join(root, "design/components.json"), "utf8"));
  assert.deepEqual(
    catalog.keys,
    Object.keys(labels).filter((key) => !key.startsWith("$")),
  );
});

test("validateLocales rejects missing placeholders or mismatched English defaults", () => {
  const contract = {
    labels: {
      close: { default: "Close" },
      removeItem: { default: "Remove {name}" },
    },
  };
  assert.throws(
    () =>
      validateLocales(
        {
          locales: {
            en: { direction: "ltr", labels: { close: "Close", removeItem: "Remove {name}" } },
            ko: { direction: "ltr", labels: { close: "닫기", removeItem: "제거" } },
          },
        },
        contract,
      ),
    /placeholders/,
  );
  assert.throws(
    () =>
      validateLocales(
        {
          locales: {
            en: { direction: "ltr", labels: { close: "Dismiss", removeItem: "Remove {name}" } },
          },
        },
        contract,
      ),
    /must match design\/components\.json/,
  );
});
