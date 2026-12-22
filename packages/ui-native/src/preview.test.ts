import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "../../..");
const CLIENT = "mobile-react-native";

test("the design preview draws every React Native component of the contract", () => {
  const { components } = JSON.parse(readFileSync(join(ROOT, "design/components.json"), "utf8")) as {
    components: { name: string; clients: Record<string, { symbol: string }> }[];
  };
  const app = join(ROOT, "apps/mobile");
  const sections = readdirSync(join(app, "src/design")).map((name) =>
    join(app, "src/design", name),
  );
  const sources = [join(app, "app/design.tsx"), ...sections]
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");
  const missing = components.flatMap(({ name, clients }) => {
    const symbol = clients[CLIENT]?.symbol;
    return symbol === undefined || new RegExp(`<${symbol}\\b`).test(sources) ? [] : [name];
  });
  assert.deepEqual(missing, []);
});
