import assert from "node:assert/strict";
import { test } from "node:test";
import { listedOptions, optionRows } from "./optionRows.ts";

const written = (options: readonly { value: string; group?: string }[]) =>
  optionRows(listedOptions(options)).map((row) =>
    row.type === "option" ? row.option.value : row.type === "name" ? `# ${row.name}` : "",
  );

test("options without groups are listed as they are given", () => {
  const options = [{ value: "a" }, { value: "b" }];
  assert.equal(listedOptions(options), options);
  assert.deepEqual(written(options), ["a", "b"]);
});

test("a group stands where its first option is, and a gap parts it from the one before", () => {
  const options = [
    { value: "a", group: "One" },
    { value: "b" },
    { value: "c", group: "Two" },
    { value: "d", group: "One" },
    { value: "e" },
  ];
  assert.deepEqual(written(options), ["# One", "a", "d", "", "b", "e", "", "# Two", "c"]);
  assert.deepEqual(
    optionRows(listedOptions(options)).flatMap((row) => (row.type === "option" ? row.index : [])),
    [0, 1, 2, 3, 4],
  );
});
