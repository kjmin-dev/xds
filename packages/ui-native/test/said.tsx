import { jest } from "@jest/globals";
import { act, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Labels } from "../src/index.ts";
import { type ComponentLabels, DEFAULT_LABELS } from "../src/labels.ts";

/** The screen a component is drawn on: without its insets, nothing that opens over it draws. */
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};

/** What the marked label of `key` holds, whatever takes the places of its template. */
export function mark(key: keyof ComponentLabels): string {
  return `‹${key}›`;
}

/** Every label as its own key, with the places of its template: `‹dateField› {name}`. */
export const MARKED = Object.fromEntries(
  Object.entries(DEFAULT_LABELS).map(([key, text]) => [
    key,
    [mark(key as keyof ComponentLabels), ...(text.match(/\{\w+\}/g) ?? [])].join(" "),
  ]),
) as ComponentLabels;

export async function show(element: ReactElement, labels: Partial<ComponentLabels> = MARKED) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Labels value={labels}>{element}</Labels>
    </SafeAreaProvider>,
  );
}

/** Lets what is open at the start come all the way in. */
export async function settle() {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
}

type Node = {
  props: Record<string, unknown>;
  children: readonly (Node | string)[] | null;
};

/**
 * Everything the native views on screen say, as React Native hands it to them: their names, their
 * hints, their values, the actions a screen reader offers, and the texts they show. A view hidden from a screen reader says its texts
 * too, since the person sees them.
 */
export function said(): string[] {
  const found: string[] = [];
  const visit = (node: Node | string) => {
    if (typeof node === "string") return;
    const { props } = node;
    const value = props.accessibilityValue as { text?: string } | undefined;
    const actions = (props.accessibilityActions ?? []) as readonly { label?: string }[];
    for (const text of [
      props.accessibilityLabel,
      props["aria-label"],
      props.accessibilityHint,
      props.placeholder,
      value?.text,
      props["aria-valuetext"],
      ...actions.map(({ label }) => label),
    ]) {
      if (typeof text === "string") found.push(text);
    }
    const children = node.children ?? [];
    const shown = children.filter((child) => typeof child === "string").join("");
    if (shown !== "") found.push(shown);
    children.forEach(visit);
  };
  const tree = screen.toJSON() as Node | Node[] | null;
  for (const root of Array.isArray(tree) ? tree : tree ? [tree] : []) visit(root);
  return found;
}
