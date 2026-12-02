import assert from "node:assert/strict";
import { test } from "node:test";
import { newerVersions, parseVersion } from "./specification.ts";

test("reads a version as the specification and its directories write it", () => {
  assert.deepEqual(parseVersion("1.0"), [1, 0, 0]);
  assert.deepEqual(parseVersion("v0_9_1"), [0, 9, 1]);
  assert.equal(parseVersion("proposals"), undefined);
});

test("finds the versions newer than the catalogs', oldest first", () => {
  const listed = ["inference_formats", "proposals", "v0_8", "v0_9", "v0_9_1", "v1_0"];
  assert.deepEqual(newerVersions(listed, "1.0"), []);
  assert.deepEqual(newerVersions([...listed, "v2_0", "v1_1"], "1.0"), ["v1_1", "v2_0"]);
  assert.deepEqual(newerVersions(listed, "0.9"), ["v0_9_1", "v1_0"]);
});
