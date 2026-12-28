// Which rows of a long Table reach the native views, in a page that scrolls and in a scroll view of
// the table's own.

import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Animated, StyleSheet, View } from "react-native";
import { Table, type TableProps } from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { show } from "./said.tsx";

type Host = { props: Record<string, unknown>; children: readonly (Host | string)[] | null };

/** What the table asks its scroll view, and the views in it, about where they are. */
const page = {
  scrollTop: 0,
  height: 700,
  scrollTo() {},
  getBoundingClientRect: () => ({ x: 0, y: 100, width: 390, height: page.height }),
};
/** How far down the page the rows start. */
const ABOVE = 500;
const views = View.prototype as unknown as Record<string, unknown>;
const before = views.getBoundingClientRect;
let scroll: Animated.Value | undefined;

beforeEach(() => {
  page.scrollTop = 0;
  page.height = 700;
  scroll = undefined;
  views.getBoundingClientRect = () => ({
    x: 0,
    y: 100 + ABOVE - page.scrollTop,
    width: 390,
    height: 0,
  });
  jest.spyOn(Animated, "attachNativeEvent").mockImplementation(((
    _view: unknown,
    _event: string,
    [mapping]: [{ nativeEvent: { contentOffset: { y: Animated.Value } } }],
  ) => {
    scroll = mapping.nativeEvent.contentOffset.y;
    return { detach() {} };
  }) as unknown as typeof Animated.attachNativeEvent);
});
afterEach(() => {
  views.getBoundingClientRect = before;
  delete views.parentElement;
  delete views.children;
  jest.restoreAllMocks();
});

/** Puts every view in the page. Without it they are in no scroll view. */
const inPage = () => {
  views.parentElement = page;
};
const scrollTo = async (top: number) => {
  page.scrollTop = top;
  await act(async () => {
    scroll?.setValue(top);
    // The table follows once a frame.
    jest.advanceTimersByTime(16);
  });
};

const COUNT = 1000;
const rows = Array.from({ length: COUNT }, (_, index) => ({
  id: String(index),
  cells: [`Row ${index}`, index < 500 ? "First half" : "Second half"],
}));
const table = (props: Partial<TableProps> = {}) => (
  <Table
    label="Files"
    columns={[
      { key: "name", label: "Name" },
      { key: "half", label: "Half" },
    ]}
    rows={rows}
    {...props}
  />
);
/** The rows drawn, by their place. */
const drawn = () =>
  screen
    .queryAllByText(/^Row \d+$/)
    .map(({ children: [text] }) => (typeof text === "string" ? Number(text.slice(4)) : Number.NaN));
/** How tall the views are that keep the room of the others, from the first. */
const rooms = () => {
  const found: number[] = [];
  const visit = (node: Host | string) => {
    if (typeof node === "string") return;
    const style = StyleSheet.flatten(node.props.style as { height?: number } | undefined);
    // Nothing else of the rows says how tall it is and no more.
    if (style && Object.keys(style).join() === "height") found.push(style.height ?? 0);
    for (const child of node.children ?? []) visit(child);
  };
  for (const root of [screen.toJSON() as Host | Host[]].flat()) visit(root);
  return found;
};
const range = () => [drawn()[0], drawn().at(-1), drawn().length];

// behavior: Table.drawsRowsInView
describe("a long table", () => {
  test("draws the rows near the view as the page scrolls", async () => {
    inPage();
    await show(table(), DEFAULT_LABELS);
    // Of 44 points each: the view ends 200 under the first, and as much again is drawn after it.
    expect(range()).toEqual([0, 29, 30]);
    await scrollTo(ABOVE + 500 * 44);
    expect(range()).toEqual([480, 539, 60]);
    await scrollTo(ABOVE + COUNT * 44);
    expect(range()).toEqual([980, 999, 20]);
    await scrollTo(0);
    expect(range()).toEqual([0, 29, 30]);
  });

  test("is as tall as all its rows are, with those it leaves out", async () => {
    inPage();
    // Of 40 points, where one that was never drawn counts as 44 until another is measured.
    views.children = Array.from({ length: 200 }, () => ({
      getBoundingClientRect: () => ({ height: 40 }),
    }));
    await show(table(), DEFAULT_LABELS);
    for (const row of [0, 100, 700, 400, 999, 0]) {
      await scrollTo(ABOVE + row * 40);
      const [first = 0] = drawn();
      expect(rooms()).toEqual([first * 40, (COUNT - first - drawn().length) * 40]);
      expect(drawn()).toContain(row);
    }
  });

  test("keeps a cell that is edited as it is scrolled out of the view", async () => {
    inPage();
    await show(table({ editable: true }), DEFAULT_LABELS);
    await fireEvent.press(screen.getByLabelText("Edit cell Name: Row 3"));
    await fireEvent.changeText(screen.getByLabelText("Edit cell Name"), "Row three");
    const field = screen.getByLabelText("Edit cell Name");
    await scrollTo(ABOVE + 500 * 44);
    expect(screen.getByLabelText("Edit cell Name")).toBe(field);
    expect(field.props.value).toBe("Row three");
    expect(screen.queryByLabelText("Edit cell Name: Row 4")).toBeNull();
    await fireEvent(field, "submitEditing");
    expect(screen.queryByLabelText("Edit cell Name")).toBeNull();
  });

  test("draws the rows of a screen that was hidden once it is shown", async () => {
    inPage();
    page.height = 0;
    await show(table(), DEFAULT_LABELS);
    expect(drawn().length).toBeLessThan(30);
    page.height = 700;
    // What holds the rows hears of its size.
    let view: ReturnType<typeof screen.getByText> | null = screen.getByText("Row 0");
    while (view && typeof view.props.onLayout !== "function") view = view.parent;
    if (view) await fireEvent(view, "layout", { nativeEvent: { layout: { height: 44_000 } } });
    expect(range()).toEqual([0, 29, 30]);
  });

  test("names the groups its rows are in", async () => {
    inPage();
    await show(table({ groupBy: "half" }), DEFAULT_LABELS);
    expect(screen.getByText("First half (500)")).toBeTruthy();
    expect(screen.queryByText("Second half (500)")).toBeNull();
    await scrollTo(ABOVE + 500 * 44);
    expect(screen.getByText("Second half (500)")).toBeTruthy();
    expect(screen.queryByText("First half (500)")).toBeNull();
  });

  test("shows what a filter leaves, wherever it was scrolled to", async () => {
    inPage();
    await show(table({ filterable: true }), DEFAULT_LABELS);
    await scrollTo(ABOVE + 900 * 44);
    await fireEvent.changeText(screen.getByLabelText("Filter column Name"), "Row 12");
    // 12, 120 to 129: under the limit, so all of them.
    expect(drawn()).toEqual([12, ...Array.from({ length: 10 }, (_, index) => 120 + index)]);
  });

  test("draws them all where nothing scrolls, and where they are few", async () => {
    await show(table(), DEFAULT_LABELS);
    expect(drawn()).toHaveLength(COUNT);
    await screen.unmount();
    inPage();
    await show(table({ rows: rows.slice(0, 99) }), DEFAULT_LABELS);
    expect(drawn()).toHaveLength(99);
  });
});
