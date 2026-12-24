import { expect, jest, test } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { Tour } from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { settle, show } from "./said.tsx";

const steps = [
  { id: "a", title: "First", description: "One" },
  { id: "b", title: "Second", description: "Two" },
];

test("a press beside the card leaves the tour open, and the back button skips it", async () => {
  const onOpenChange = jest.fn();
  await show(<Tour open steps={steps} onOpenChange={onOpenChange} />, DEFAULT_LABELS);
  await settle();
  const card = screen.getByLabelText("First");
  const beside = card.parent?.children.filter((view) => view !== card) ?? [];
  expect(beside).not.toHaveLength(0);
  for (const view of beside) {
    if (typeof view !== "string") await fireEvent.press(view);
  }
  expect(onOpenChange).not.toHaveBeenCalled();

  let window = card.parent;
  while (window && !window.props.onRequestClose) window = window.parent;
  if (!window) throw new Error("the tour has no window");
  await fireEvent(window, "requestClose");
  expect(onOpenChange.mock.calls).toEqual([[false]]);
});
