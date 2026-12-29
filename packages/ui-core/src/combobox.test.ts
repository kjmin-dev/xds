import assert from "node:assert/strict";
import { test } from "node:test";
import {
  asksToCreate,
  isCreateOption,
  matchOptions,
  newOptionName,
  withCreateOption,
} from "./combobox.ts";
import { foldText } from "./fold-text.ts";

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

test("what was typed is a new name where no option has it, as the search compares them", () => {
  assert.equal(newOptionName(CITIES, "  Porto "), "Porto");
  // A part of a name is not that name.
  assert.equal(newOptionName(CITIES, "Seo"), "Seo");
  for (const typed of ["", "  ", "seoul", " SAO  paulo", "são paulo"]) {
    assert.equal(newOptionName(CITIES, typed), undefined, typed);
  }
});

test("the row that creates an option is the last, and stands for no option of the app's", () => {
  const listed = [{ value: "seoul", label: "Seoul" }];
  const chosen = [{ value: "porto", label: "Porto" }];
  const label = 'Create "{name}"';
  const rows = withCreateOption(listed, chosen, " se$& ", label);
  // As it was typed, whatever a replacement would read in it.
  assert.deepEqual(labels(rows), ["Seoul", 'Create "se$&"']);
  assert.deepEqual(rows.map(isCreateOption), [false, true]);
  assert.equal(asksToCreate(rows.map((row) => row.value)), true);
  assert.equal(asksToCreate(["seoul"]), false);
  assert.equal(withCreateOption(listed, chosen, "seoul", label), listed);
  // One that is chosen has its name, though the app does not list it now.
  assert.equal(withCreateOption(listed, chosen, "PORTO", label), listed);
});
