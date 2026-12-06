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
  resolvedLabelDirection,
  resolveLabelLocale,
} from "./labels-core.ts";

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
  const outer = mergeLabels(DEFAULT_LABELS, { close: "닫기", back: "뒤로" });
  const inner = mergeLabels(outer, { back: "이전", clear: undefined });
  assert.deepEqual(inner, { ...DEFAULT_LABELS, close: "닫기", back: "이전" });
});

test("locale presets resolve BCP-47 tags and writing direction", () => {
  assert.deepEqual([...LABEL_LOCALES], ["ar", "de", "en", "es", "fr", "ja", "ko", "zh-Hans"]);
  assert.equal(resolveLabelLocale("ko-KR"), "ko");
  assert.equal(resolveLabelLocale("zh-CN"), "zh-Hans");
  assert.equal(resolveLabelLocale("zh-TW"), "en");
  assert.equal(resolveLabelLocale("ar-SA"), "ar");
  assert.equal(directionForLocale("ar"), "rtl");
  assert.equal(directionForLocale("ko"), "ltr");
  assert.equal(labelsForLocale("ko-KR").close, LABELS_BY_LOCALE.ko.close);
  assert.equal(resolvedLabelDirection("ar-SA", false), undefined);
  assert.equal(resolvedLabelDirection("ar-SA", true), "rtl");
  assert.equal(resolvedLabelDirection("ko-KR", true), "ltr");
});
