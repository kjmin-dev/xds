import assert from "node:assert/strict";
import { test } from "node:test";
import {
  matchOptions,
  removeItemLabel,
  removeOptionValue,
  selectedOptions,
  toggleOptionValues,
} from "./comboboxMatches.ts";
import { foldText } from "./foldText.ts";

const CITIES = ["Seoul", "São Paulo", "Busan", "Lisbon", "Osaka"].map((label) => ({ label }));
const labels = (options: readonly { label: string }[]) => options.map((option) => option.label);

test("text is compared without case, accents or extra spaces", () => {
  assert.equal(foldText("  São   Paulo "), "sao paulo");
});

test("with nothing typed every option is offered, in its order", () => {
  assert.deepEqual(labels(matchOptions(CITIES, "")), labels(CITIES));
  assert.deepEqual(labels(matchOptions(CITIES, "   ")), labels(CITIES));
});

test("the options that start with what was typed come before those that hold it", () => {
  assert.deepEqual(labels(matchOptions(CITIES, "s")), [
    "Seoul",
    "São Paulo",
    "Busan",
    "Lisbon",
    "Osaka",
  ]);
  assert.deepEqual(labels(matchOptions(CITIES, "sa")), ["São Paulo", "Busan", "Osaka"]);
  assert.deepEqual(labels(matchOptions(CITIES, "SAO p")), ["São Paulo"]);
});

test("nothing matches what no label holds", () => {
  assert.deepEqual(matchOptions(CITIES, "tokyo"), []);
});

test("toggleOptionValues and removeOptionValue preserve options order", () => {
  const options = [
    { value: "berlin", label: "Berlin" },
    { value: "lisbon", label: "Lisbon" },
    { value: "seoul", label: "Seoul" },
  ] as const;

  assert.deepEqual(toggleOptionValues(options, ["seoul"], "berlin"), ["berlin", "seoul"]);
  assert.deepEqual(toggleOptionValues(options, ["berlin", "seoul"], "seoul"), ["berlin"]);
  assert.deepEqual(removeOptionValue(options, ["berlin", "lisbon", "seoul"], "lisbon"), [
    "berlin",
    "seoul",
  ]);
  assert.deepEqual(
    selectedOptions(options, ["seoul", "berlin"]).map((option) => option.label),
    ["Berlin", "Seoul"],
  );
  assert.equal(removeItemLabel("Remove {name}", "Berlin"), "Remove Berlin");
});
