import { colors, typography } from "@acme/tokens";
import { expect, jest, test } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking, Platform, StyleSheet, type TextStyle, type ViewStyle } from "react-native";
import { Message } from "../src/Message.tsx";
import { NewestMessage } from "../src/theme.ts";
import { said } from "./said.tsx";

const MARKDOWN = `## What failed

Two checks **failed** in [the *web* suite](https://xds.dev/runs/1):

3. \`build\`, on ~~Tuesday~~ today
4. \`test\`
   - in Safari

> Try it again.

\`\`\`sh
pnpm test
\`\`\`

| Check | Time |
| --- | --: |
| build | 12 |

---

<img src=x> ![A chart](https://xds.dev/chart.png) [no](javascript:alert(1))`;

type Host = {
  type: string;
  props: Record<string, unknown>;
  children: readonly (Host | string)[] | null;
};

/** Every host view on the screen, from the outermost in. */
function hosts(): Host[] {
  const found: Host[] = [];
  const visit = (node: Host | string) => {
    if (typeof node === "string") return;
    found.push(node);
    node.children?.forEach(visit);
  };
  const drawn = screen.toJSON() as Host | Host[] | null;
  for (const root of drawn === null ? [] : [drawn].flat()) visit(root);
  return found;
}

const styleOf = (text: string): TextStyle =>
  StyleSheet.flatten(screen.getAllByText(text)[0]?.props.style as TextStyle) ?? {};

const words = (node: Host | string): string =>
  typeof node === "string" ? node : (node.children ?? []).map(words).join("");

test("in Markdown each block and mark is drawn as what it stands for", async () => {
  // behavior: Message.drawsMarkdown
  await render(<Message role="assistant" markdown content={MARKDOWN} />);
  expect(screen.getByRole("heading", { name: "What failed" })).toBeTruthy();
  // The pieces of a paragraph are texts in one text, which can be selected.
  const line = screen.getByText("Two checks failed in the web suite:");
  expect(line.props.selectable).toBe(true);
  expect(styleOf("failed").fontWeight).toBe(typography.bodyStrong.fontWeight);
  expect(styleOf("web").fontStyle).toBe("italic");
  expect(styleOf("web").textDecorationLine).toBe("underline");
  expect(styleOf("Tuesday").textDecorationLine).toBe("line-through");
  expect(styleOf("build").fontFamily).toBe(Platform.OS === "ios" ? "Menlo" : "monospace");
  // A list in a list, each from where it starts.
  expect(screen.getByText("3.")).toBeTruthy();
  expect(screen.getByText("4.")).toBeTruthy();
  const items = hosts().filter(({ props }) => props.role === "listitem");
  expect(items.map(words)).toEqual(["3.build, on Tuesday today", "4.test•in Safari", "•in Safari"]);
  expect(screen.getByText("Try it again.")).toBeTruthy();
  // The library's own code and table.
  expect(screen.getByText("SH")).toBeTruthy();
  expect(screen.getByText("pnpm test")).toBeTruthy();
  expect(said()).toContain("Check, Time");
  // HTML is text.
  expect(screen.getByText("<img src=x> A chart no")).toBeTruthy();
});

test("a user's message is as wide as its text, and as it may be with code in it", async () => {
  const width = () =>
    hosts()
      .map(({ props }) => StyleSheet.flatten(props.style as ViewStyle) ?? {})
      .find(({ alignSelf }) => alignSelf === "flex-end")?.width;
  await render(<Message role="user" markdown content={"- one\n- two"} />);
  expect(width()).toBeUndefined();
  await screen.rerender(<Message role="user" markdown content={"- one\n\n  ```\n  two\n  ```"} />);
  expect(width()).toBe("88%");
});

test("without it the marks are drawn as they are written", async () => {
  await render(<Message role="user" content="**as** written" />);
  expect(screen.getByText("**as** written")).toBeTruthy();
});

test("a link opens a safe address alone, in the app where it asks for it", async () => {
  // behavior: Message.opensSafeLinks
  const opened: string[] = [];
  await render(
    <Message
      role="assistant"
      markdown
      content={MARKDOWN}
      onLinkPress={(href) => opened.push(href)}
    />,
  );
  const links = screen.getAllByRole("link");
  expect(links.map((link) => words(link as unknown as Host))).toEqual(["the web suite", "A chart"]);
  expect(StyleSheet.flatten(links[0]?.props.style as TextStyle)?.color).toBe(colors.light.linkText);
  const system = jest.spyOn(Linking, "openURL").mockResolvedValue();
  await fireEvent.press(screen.getByText("the web suite"));
  expect(opened).toEqual(["https://xds.dev/runs/1"]);
  expect(system).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText("<img src=x> A chart no"));
  expect(opened).toHaveLength(1);
  // The app's word is asked for as the link is pressed, and without it the system opens it.
  await screen.rerender(<Message role="assistant" markdown content={MARKDOWN} />);
  await fireEvent.press(screen.getByText("A chart"));
  expect(system.mock.calls).toEqual([["https://xds.dev/chart.png"]]);
  system.mockRestore();
});

test("a screen reader hears what a message says, and not its marks", async () => {
  // behavior: Message.drawsMarkdown
  const heard: string[] = [];
  await render(
    <NewestMessage value={(text: string) => heard.push(text)}>
      <Message role="assistant" author="Acme" markdown content={"**Two** checks\n\n- `build`"} />
    </NewestMessage>,
  );
  expect(heard).toEqual(["Acme. Two checks\nbuild"]);
});

test("the cursor is at the end of what has come, and on its own line after a block of code", async () => {
  // behavior: Message.drawsMarkdown
  const arriving = (content: string) => (
    <Message role="assistant" markdown streaming content={content} />
  );
  /** The words of the text that the cursor, the one view in a text, stands in. */
  const cursors = () =>
    hosts()
      .filter(
        ({ type, children }) =>
          type === "Text" &&
          children?.some((child) => typeof child !== "string" && child.type === "View"),
      )
      .map(words);
  await render(arriving("# Plan\n\n- Read the **first"));
  // A mark that is still open is text.
  expect(cursors()).toEqual(["Read the **first"]);
  await screen.rerender(arriving("# Plan\n\n- Read the **first** file\n- Then the second"));
  expect(cursors()).toEqual(["Then the second"]);
  await screen.rerender(arriving("# Plan\n\n```ts\nconst"));
  expect(cursors()).toEqual([""]);
  await screen.rerender(arriving(""));
  expect(cursors()).toEqual([""]);
});
