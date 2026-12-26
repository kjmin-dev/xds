import { expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { type DiffLine, DiffView } from "../src/index.ts";
import { said, show } from "./said.tsx";

// Lines as an agent may send them: their types come from data that nothing checked.
const lines = [
  { type: "context", content: "one" },
  { type: "removed", content: "two", oldLine: 2 },
  { type: "added", content: "three", newLine: 2 },
  { type: "unchanged", content: "four", oldLine: 3, newLine: 3 },
  { content: "five" },
] as DiffLine[];

// behavior: DiffView.drawsUnknownTypes
test("a line of a type that is not known is drawn as one that did not change", async () => {
  const known = lines.map((line) =>
    line.type === "added" || line.type === "removed" ? line : { ...line, type: "context" as const },
  );
  for (const layout of ["unified", "split"] as const) {
    await show(<DiffView label="Change" filename="a.ts" lines={known} layout={layout} />);
    const [drawn, spoken] = [JSON.stringify(screen.toJSON()), said()];
    await screen.unmount();
    await show(<DiffView label="Change" filename="a.ts" lines={lines} layout={layout} />);
    expect(said()).toEqual(spoken);
    expect(JSON.stringify(screen.toJSON())).toBe(drawn);
    expect(spoken).toEqual(expect.arrayContaining(["+1", "-1", "four", "five"]));
    await screen.unmount();
  }
});
