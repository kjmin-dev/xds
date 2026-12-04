import assert from "node:assert/strict";
import { test } from "node:test";
import { sharedComponents, writeList } from "./readme.ts";

test("the list names the components every client has, in alphabetical order", () => {
  const contract = {
    components: [
      { name: "Toast", clients: { web: {}, gpui: {} } },
      { name: "Sidebar", clients: { web: {} } },
      { name: "Avatar", clients: { gpui: {}, web: {} } },
    ],
  };
  assert.deepEqual(sharedComponents(contract), ["Avatar", "Toast"]);
});

test("the list replaces what is between the markers, one name a line, whatever was there", () => {
  const readme = [
    "- Components: <!-- components: written by the token build -->",
    "  Stale,",
    "  <<<<<<< HEAD",
    "  and Old. <!-- /components -->",
    "  More.",
    "",
  ].join("\n");
  assert.equal(
    writeList(readme, ["Avatar", "Badge", "Toast"], "and ", "README.md"),
    [
      "- Components: <!-- components: written by the token build -->",
      "  Avatar,",
      "  Badge,",
      "  and Toast. <!-- /components -->",
      "  More.",
      "",
    ].join("\n"),
  );
  assert.throws(() => writeList("- Components: A.\n", ["A"], "", "README.md"), /README\.md has no/);
});
