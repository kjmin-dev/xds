// How a person leaves a Dialog.

import { describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { Dialog } from "../src/index.ts";
import { settle, show } from "./said.tsx";

type Host = {
  type: string;
  props: Record<string, unknown>;
  children: readonly (Host | string)[] | null;
};

/** Every view on the screen, from the outermost in. */
function views(): Host[] {
  const visit = (node: Host | string): Host[] =>
    typeof node === "string" ? [] : [node, ...(node.children ?? []).flatMap(visit)];
  const drawn = screen.toJSON() as Host | Host[] | null;
  return drawn === null ? [] : [drawn].flat().flatMap(visit);
}

/** The area around the dialog, which a screen reader does not see. */
const outside = () => views().find(({ props }) => props.importantForAccessibility === "no");

async function touch(view: Host | undefined) {
  const press = view?.props.onClick as ((event: object) => void) | undefined;
  await act(async () => press?.({ persist() {}, stopPropagation() {} }));
}

describe("Dialog", () => {
  // behavior: Dialog.staysOnPressOutside
  test.each([{ stays: false }, { stays: true }])(
    "a tap outside closes it unless it is told to stay ($stays)",
    async ({ stays }) => {
      const onClose = jest.fn();
      await show(
        <Dialog open title="Rename" dismissOnPressOutside={!stays} onClose={onClose}>
          <Text>Inside</Text>
        </Dialog>,
      );
      await settle();
      expect(outside()).toBeDefined();
      await touch(outside());
      expect(onClose).toHaveBeenCalledTimes(stays ? 0 : 1);
      // A screen reader's gesture for leaving it.
      const dialog = views().find(({ props }) => props.role === "dialog");
      const escape = dialog?.props.onAccessibilityEscape as (() => void) | undefined;
      expect(escape).toBeDefined();
      await act(async () => escape?.());
      expect(onClose).toHaveBeenCalledTimes(stays ? 1 : 2);
    },
  );
});
