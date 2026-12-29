// The components these tests draw are the ones an app gets, compiled by React Compiler. Without
// this a change of the configuration would leave them as they are written, and nothing would say so.

import { expect, test } from "@jest/globals";
import { useState } from "react";
import { Text } from "react-native";
import { Table } from "../src/index.ts";

test("React Compiler has been through the components", () => {
  expect(String(Table)).toMatch(/_compilerRuntime\.c\)\(\d+\)/);
});

test("and through what a test draws them with", () => {
  function Counter() {
    const [count] = useState(0);
    return <Text>{count}</Text>;
  }
  expect(String(Counter)).toMatch(/_compilerRuntime\.c\)\(\d+\)/);
});
