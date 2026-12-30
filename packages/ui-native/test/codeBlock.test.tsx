import { colors } from "@acme/tokens";
import { expect, test } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { CodeBlock } from "../src/CodeBlock.tsx";
import { Message } from "../src/Message.tsx";

const CODE = 'const total = 3; // sum\n\nreturn "done";';

test("the parts of the code are colored by its language", async () => {
  // behavior: CodeBlock.highlightsCode
  await render(<CodeBlock code={CODE} language="ts" />);
  const colorOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color;
  const c = colors.light;
  expect(colorOf("const")).toBe(c.codeBlockKeyword);
  expect(colorOf("3")).toBe(c.codeBlockNumber);
  expect(colorOf("// sum")).toBe(c.codeBlockComment);
  expect(colorOf('"done"')).toBe(c.codeBlockString);
});

test("the code is one text that can be selected, and the numbers of its lines are not in it", async () => {
  // behavior: CodeBlock.selectsText
  await render(<CodeBlock code={CODE} showLineNumbers />);
  expect(screen.getByText(CODE).props.selectable).toBe(true);
  expect(screen.getByText("1\n2\n3").props.selectable).not.toBe(true);
});

test("the text of a message can be selected", async () => {
  // behavior: Message.selectsText
  await render(<Message role="assistant" content="Two of the checks failed." />);
  expect(screen.getByText("Two of the checks failed.").props.selectable).toBe(true);
});
