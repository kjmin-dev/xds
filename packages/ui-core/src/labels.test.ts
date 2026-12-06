import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  DEFAULT_LABELS,
  directionForLocale,
  LABEL_LOCALES,
  LABELS_BY_LOCALE,
  labelsForLocale,
  mergeLabels,
  resolveLabelLocale,
  resolveProvidedLabels,
} from "./labels.ts";
import { directionParam, localeParam } from "./preview/page.ts";

type Contract = { labels: Record<string, { default: string } | string> };

test("the built-in labels are the contract's, with its defaults", () => {
  const contract = JSON.parse(
    readFileSync(join(import.meta.dirname, "../../../design/components.json"), "utf8"),
  ) as Contract;
  const expected = Object.fromEntries(
    Object.entries(contract.labels).flatMap(([key, label]) =>
      typeof label === "string" ? [] : [[key, label.default]],
    ),
  );
  assert.deepEqual({ ...DEFAULT_LABELS }, expected);
});

test("the contract lists the labels in alphabetical order", () => {
  const contract = JSON.parse(
    readFileSync(join(import.meta.dirname, "../../../design/components.json"), "utf8"),
  ) as Contract;
  const keys = Object.keys(contract.labels).filter((key) => !key.startsWith("$"));
  // Sorted, two changes that each add a label add it in different places, not both at the end.
  assert.deepEqual(
    keys,
    keys.toSorted(),
    "keep the keys of `labels` in design/components.json in alphabetical order",
  );
});

test("an inner provider replaces only the labels it names", () => {
  const outer = mergeLabels(undefined, { close: "닫기", back: "뒤로" });
  assert.equal(outer.close, "닫기");
  assert.equal(outer.dismiss, "Dismiss");
  const inner = mergeLabels(outer, { back: "이전", clear: undefined });
  assert.deepEqual(inner, { ...DEFAULT_LABELS, close: "닫기", back: "이전" });
});

test("locale presets resolve BCP-47 tags, direction, and overrides", () => {
  assert.deepEqual([...LABEL_LOCALES], ["ar", "de", "en", "es", "fr", "ja", "ko", "zh-Hans"]);
  assert.equal(resolveLabelLocale("ko-KR"), "ko");
  assert.equal(resolveLabelLocale("ja_JP"), "ja");
  assert.equal(resolveLabelLocale("zh-CN"), "zh-Hans");
  assert.equal(resolveLabelLocale("zh-Hans-SG"), "zh-Hans");
  assert.equal(resolveLabelLocale("zh-TW"), "en");
  assert.equal(resolveLabelLocale("ar-SA"), "ar");
  assert.equal(resolveLabelLocale("unknown"), "en");

  assert.equal(directionForLocale("ar-EG"), "rtl");
  assert.equal(directionForLocale("ko-KR"), "ltr");
  assert.deepEqual(labelsForLocale("en"), { ...DEFAULT_LABELS });
  assert.equal(labelsForLocale("ko-KR").close, LABELS_BY_LOCALE.ko.close);

  const resolved = resolveProvidedLabels(DEFAULT_LABELS, "ar-SA", { dismiss: "إخفاء" });
  assert.equal(resolved.close, LABELS_BY_LOCALE.ar.close);
  assert.equal(resolved.dismiss, "إخفاء");
});

test("preview query helpers resolve locale and writing direction with explicit ?dir override", () => {
  assert.equal(localeParam(""), undefined);
  assert.equal(directionParam("", undefined), undefined);
  assert.equal(localeParam("?locale=ar-SA"), "ar-SA");
  assert.equal(directionParam("?locale=ar-SA", "ar-SA"), "rtl");
  assert.equal(directionParam("?locale=ar-SA&dir=ltr", "ar-SA"), "ltr");
  assert.equal(directionParam("?locale=ko&dir=rtl", "ko"), "rtl");
  assert.equal(directionParam("?dir=rtl", undefined), "rtl");
});
