// What a Table does with the flags of its columns, and with the text of a cell that is edited.

import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { AccessibilityInfo, I18nManager, Platform, View } from "react-native";
import { State } from "react-native-gesture-handler";
import {
  Badge,
  Button,
  Table,
  type TableCellEdit,
  type TableColumn,
  type TableProps,
} from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { show } from "./said.tsx";

const rows = [
  { id: "1", cells: ["Brief", "Ada", "2"] },
  { id: "2", cells: ["Budget", "Grace", "3"] },
];
/** A column that says yes, one that says no, and one that leaves it to the table. */
const columns = (flag: "editable" | "filterable" | "hideable"): TableColumn[] => [
  { key: "name", label: "Name", [flag]: true },
  { key: "owner", label: "Owner", [flag]: false },
  { key: "size", label: "Size" },
];
const named = (pattern: RegExp) =>
  screen
    .queryAllByLabelText(pattern)
    .map(({ props }) => props["aria-label"] ?? props.accessibilityLabel);

// behavior: Table.columnsDecide
describe("what a column says wins over the table, and one that says nothing takes the table's", () => {
  test("editable", async () => {
    const table = (editable: boolean) => (
      <Table
        label="Files"
        columns={columns("editable")}
        rows={rows.slice(0, 1)}
        editable={editable}
      />
    );
    await show(table(true), DEFAULT_LABELS);
    expect(named(/^Edit/)).toEqual(["Edit cell Name: Brief", "Edit cell Size: 2"]);
    await screen.unmount();
    await show(table(false), DEFAULT_LABELS);
    expect(named(/^Edit/)).toEqual(["Edit cell Name: Brief"]);
  });

  test("filterable", async () => {
    const table = (filterable: boolean, given = columns("filterable")) => (
      <Table label="Files" columns={given} rows={rows} filterable={filterable} />
    );
    await show(table(true), DEFAULT_LABELS);
    expect(named(/^Filter/)).toEqual(["Filter column Name", "Filter column Size"]);
    await screen.unmount();
    await show(table(false), DEFAULT_LABELS);
    expect(named(/^Filter/)).toEqual(["Filter column Name"]);
    await fireEvent.changeText(screen.getByLabelText("Filter column Name"), "bud");
    expect(screen.queryByText("Brief")).toBeNull();
    expect(screen.getByText("Budget")).toBeTruthy();
  });

  test("hideable", async () => {
    await show(
      <Table label="Files" columns={columns("hideable")} rows={rows} columnToggle />,
      DEFAULT_LABELS,
    );
    await fireEvent.press(screen.getByLabelText(DEFAULT_LABELS.columns));
    expect(named(/^(Name|Owner|Size)$/)).toEqual(["Name", "Size"]);
  });
});

// behavior: Table.editsCells
describe("the text of an edited cell is handed over once", () => {
  const open = async () => {
    const edits: TableCellEdit[] = [];
    await show(
      <Table
        label="Files"
        columns={[
          { key: "name", label: "Name" },
          { key: "owner", label: "Owner" },
        ]}
        rows={rows}
        editable
        onCellEdit={(edit) => edits.push(edit)}
      />,
      DEFAULT_LABELS,
    );
    await fireEvent.press(screen.getByLabelText("Edit cell Name: Brief"));
    const field = screen.getByLabelText("Edit cell Name");
    await fireEvent.changeText(field, "Plan");
    return { edits, field };
  };
  const plan = { rowId: "1", column: "name", value: "Plan" };

  test("on Return, which the blur of the field follows", async () => {
    const { edits, field } = await open();
    const { onSubmitEditing, onBlur } = field.props;
    // Both before the table is drawn again, as the platform can send them.
    await act(async () => {
      onSubmitEditing?.({ nativeEvent: { text: "Plan" } });
      onBlur?.({ nativeEvent: {} });
    });
    expect(edits).toEqual([plan]);
    expect(screen.queryByLabelText("Edit cell Name")).toBeNull();
  });

  test("as the field is left", async () => {
    const { edits, field } = await open();
    await fireEvent(field, "blur", { nativeEvent: {} });
    expect(edits).toEqual([plan]);
  });

  test("as another cell opens, whose own text the late blur leaves alone", async () => {
    const { edits, field } = await open();
    const { onBlur } = field.props;
    await fireEvent.press(screen.getByLabelText("Edit cell Owner: Grace"));
    expect(edits).toEqual([plan]);
    await act(async () => onBlur?.({ nativeEvent: {} }));
    expect(edits).toEqual([plan]);
    const next = screen.getByLabelText("Edit cell Owner");
    expect(next.props.value).toBe("Grace");
    await fireEvent.changeText(next, "Joan");
    await fireEvent(next, "submitEditing", { nativeEvent: { text: "Joan" } });
    expect(edits).toEqual([plan, { rowId: "2", column: "owner", value: "Joan" }]);
  });

  test("and not at all on Escape", async () => {
    for (const event of ["keyPress", "keyDown"]) {
      const { edits, field } = await open();
      const { onBlur } = field.props;
      await fireEvent(field, event, { nativeEvent: { key: "a" } });
      expect(screen.getByLabelText("Edit cell Name")).toBeTruthy();
      await fireEvent(field, event, { nativeEvent: { key: "Escape" } });
      await act(async () => onBlur?.({ nativeEvent: {} }));
      expect(edits).toEqual([]);
      expect(screen.getByLabelText("Edit cell Name: Brief")).toBeTruthy();
      await screen.unmount();
    }
  });
});

const services = [
  { id: "api", cells: ["Gateway", "Running", ""], details: "Two regions." },
  { id: "mail", cells: ["Mail", "Stopped", ""] },
];
const drawn: TableColumn[] = [
  { key: "name", label: "Service" },
  { key: "state", label: "State", custom: true, filterable: true },
  { key: "action", label: "Action", custom: true },
];

// behavior: Table.drawsCustomCells
test("the app draws the cells of a custom column, which still filter by their text", async () => {
  await show(
    <Table
      label="Services"
      columns={drawn}
      rows={services}
      editable
      renderCell={({ rowId, column, value }) =>
        column === "state" ? (
          <Badge label={`${rowId} is ${value}`} />
        ) : (
          <Button label={`Stop ${rowId}`} />
        )
      }
    />,
    DEFAULT_LABELS,
  );
  expect(screen.getByText("api is Running")).toBeTruthy();
  expect(screen.getByText("Stop mail")).toBeTruthy();
  // Only the column of text is the table's to edit.
  expect(named(/^Edit/)).toEqual(["Edit cell Service: Gateway", "Edit cell Service: Mail"]);
  await fireEvent.changeText(screen.getByLabelText("Filter column State"), "runn");
  expect(screen.queryByText("mail is Stopped")).toBeNull();
  expect(screen.getByText("api is Running")).toBeTruthy();
});

// behavior: Table.pressesRows
describe("a row is pressed", () => {
  const press = async (columns = drawn, editable = false) => {
    const pressed: string[] = [];
    const stopped: string[] = [];
    const selected: string[][] = [];
    await show(
      <Table
        label="Services"
        columns={columns}
        rows={services}
        editable={editable}
        selectable
        expandable
        onSelectedRowsChange={(ids) => selected.push(ids)}
        onRowPress={(id) => pressed.push(id)}
        renderCell={({ rowId, column, value }) =>
          column === "action" ? (
            <Button label={`Stop ${rowId}`} onPress={() => stopped.push(rowId)} />
          ) : (
            <Badge label={value} />
          )
        }
      />,
      DEFAULT_LABELS,
    );
    return { pressed, stopped, selected };
  };

  test("anywhere but on what its cells hold", async () => {
    const { pressed, stopped, selected } = await press();
    await fireEvent.press(screen.getByText("Running"));
    expect(pressed).toEqual(["api"]);
    await fireEvent.press(screen.getByText("Stop api"));
    await fireEvent.press(screen.getByLabelText("Select row Gateway"));
    await fireEvent.press(screen.getByLabelText("Expand row Gateway"));
    expect(stopped).toEqual(["api"]);
    expect(selected).toEqual([["api"]]);
    expect(pressed).toEqual(["api"]);
  });

  test("by a screen reader on its first text, or on what the app draws where all text is edited", async () => {
    const { pressed } = await press();
    const tap = async (text: string) => {
      const button = screen
        .getAllByRole("button")
        .find((element) => within(element).queryByText(text) && element.props.onAccessibilityTap);
      if (!button) throw new Error(`no button of a row holds ${text}`);
      await fireEvent(button, "accessibilityTap");
    };
    await tap("Mail");
    expect(pressed).toEqual(["mail"]);
    await screen.unmount();
    const drawnFirst = await press(drawn, true);
    await tap("Running");
    expect(drawnFirst.pressed).toEqual(["api"]);
  });

  test("not where the table edits every column", async () => {
    const { pressed } = await press([{ key: "name", label: "Service" }], true);
    expect(screen.getByLabelText("Edit cell Service: Mail")).toBeTruthy();
    expect(screen.queryAllByRole("button").some(({ props }) => props.onAccessibilityTap)).toBe(
      false,
    );
    expect(pressed).toEqual([]);
  });
});

// behavior: Table.movesColumns
describe("a column is put in order by the grip in its header", () => {
  const planets: TableColumn[] = [
    { key: "name", label: "Name", sortable: true },
    { key: "kind", label: "Kind" },
    { key: "moons", label: "Moons", align: "end" },
    { key: "year", label: "Year", align: "end" },
  ];
  const jupiter = [{ id: "jupiter", cells: ["Jupiter", "Gas", "95", "12"] }];

  const shown = async (props: Partial<TableProps> = {}) => {
    const orders: string[][] = [];
    const sorts: string[] = [];
    await show(
      <Table
        label="Planets"
        columns={planets}
        rows={jupiter}
        reorderableColumns
        onColumnOrderChange={(keys) => orders.push(keys)}
        onSortChange={({ column }) => sorts.push(column)}
        {...props}
      />,
      DEFAULT_LABELS,
    );
    return { orders, sorts };
  };
  const grip = (column: string) => screen.getByLabelText(`Move column: ${column}`);
  /** The columns by their grips, and the texts of the one row, both as they are shown. */
  const columnsShown = () => named(/^Move column: /).map((name) => name.slice(13));
  const cellsShown = () =>
    screen
      .queryAllByText(/^(Jupiter|Gas|95|12)$/)
      .map(({ children: [text] }) => (typeof text === "string" ? text : ""));

  type Host = ReturnType<typeof grip>;
  /** Lays the headers out, each 100 wide, from the leading edge of a table 390 wide. */
  const layOut = async () => {
    for (const column of columnsShown()) {
      let header: Host | null = grip(column);
      while (header && header.props.role !== "columnheader") header = header.parent;
      if (!header) throw new Error(`no header holds the grip of ${column}`);
      await fireEvent(header, "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 100, height: 36 } },
      });
    }
  };
  /** A finger on the grip of a column, as the native recognizer tells of it. */
  const finger = (column: string) => {
    let host: Host | null = grip(column);
    while (host && !host.props.handlerTags) host = host.parent;
    if (!host) throw new Error(`nothing hears a finger on the grip of ${column}`);
    const [handlerTag] = host.props.handlerTags as number[];
    const send = (event: string, state: number, x: number, oldState?: number) =>
      act(async () => {
        const handlerData = { absoluteX: x, absoluteY: 20, x, y: 20, translationX: 0 };
        host.props[event]({
          nativeEvent: { state, oldState, handlerTag, handlerData },
          state,
          oldState,
          handlerTag,
          handlerData,
        });
      });
    return {
      down: async () => {
        await send("onGestureHandlerStateChange", State.BEGAN, 10, State.UNDETERMINED);
        await send("onGestureHandlerStateChange", State.ACTIVE, 10, State.BEGAN);
      },
      move: (x: number) => send("onGestureHandlerEvent", State.ACTIVE, x),
      up: (x: number) => send("onGestureHandlerStateChange", State.END, x, State.ACTIVE),
      cancel: (x: number) => send("onGestureHandlerStateChange", State.CANCELLED, x, State.ACTIVE),
    };
  };

  const { isRTL } = I18nManager;
  afterEach(() => {
    I18nManager.isRTL = isRTL;
    jest.restoreAllMocks();
  });

  test.each([false, true])("which a finger drags, right to left: %s", async (rtl) => {
    I18nManager.isRTL = rtl;
    // Counted from the edge the line starts at.
    const at = (x: number) => (rtl ? 390 - x : x);
    const { orders, sorts } = await shown();
    await layOut();
    expect(columnsShown()).toEqual(["Name", "Kind", "Moons", "Year"]);
    const first = finger("Name");
    await first.down();
    await first.move(at(140));
    await first.move(at(160));
    await first.move(at(255));
    expect(orders).toEqual([]);
    await first.up(at(255));
    // Once, however many columns it went past.
    expect(orders).toEqual([["kind", "moons", "name", "year"]]);
    expect(columnsShown()).toEqual(["Kind", "Moons", "Name", "Year"]);
    // The cells go with their column, and the header that was dragged is not pressed.
    expect(cellsShown()).toEqual(["Gas", "95", "Jupiter", "12"]);
    expect(sorts).toEqual([]);

    const last = finger("Year");
    await last.down();
    await last.move(at(20));
    await last.up(at(20));
    expect(orders).toEqual([orders[0], ["year", "kind", "moons", "name"]]);
  });

  test("and not where the drag is given up, or ends where it began", async () => {
    const { orders } = await shown();
    await layOut();
    const kind = finger("Kind");
    await kind.down();
    await kind.move(260);
    await kind.cancel(260);
    await kind.down();
    await kind.move(260);
    await kind.move(180);
    await kind.up(180);
    expect(orders).toEqual([]);
    expect(columnsShown()).toEqual(["Name", "Kind", "Moons", "Year"]);
  });

  test("near the edge of a table that scrolls sideways, which goes on under the finger", async () => {
    const views = View.prototype as unknown as Record<string, unknown>;
    const before = { rect: views.getBoundingClientRect, first: views.firstElementChild };
    const scrolls: number[] = [];
    const rect = (x: number, width: number) => ({ x, y: 0, width, height: 36 });
    const strip = {
      scrollTo: ({ x }: { x: number }) => scrolls.push(x),
      getBoundingClientRect: () => rect(0, 200),
    };
    // The table shows 200 of its columns' 400: each asks for 100.
    Object.defineProperties(views, {
      parentElement: { configurable: true, get: () => strip },
      firstElementChild: {
        configurable: true,
        get: () => ({ getBoundingClientRect: () => rect(0, 0) }),
      },
      lastElementChild: {
        configurable: true,
        get: () => ({
          children: planets.map(() => ({ getBoundingClientRect: () => rect(0, 100) })),
        }),
      },
    });
    views.getBoundingClientRect = () => rect(0, 200);
    try {
      const { orders } = await shown();
      await layOut();
      views.getBoundingClientRect = () => rect(0, 400);
      const name = finger("Name");
      await name.down();
      await name.move(199);
      await act(async () => jest.advanceTimersByTime(16 * 60));
      // No further than its end.
      expect(scrolls.at(-1)).toBe(200);
      await name.up(199);
      expect(orders).toEqual([["kind", "moons", "year", "name"]]);
    } finally {
      views.getBoundingClientRect = before.rect;
      for (const name of ["parentElement", "firstElementChild", "lastElementChild"])
        delete views[name];
    }
  });

  test("which a screen reader has as a slider from the first place to the last", async () => {
    const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockReturnValue();
    const { orders } = await shown({ hiddenColumns: ["kind"] });
    const place = () => {
      const { props } = grip("Name");
      expect(props.accessibilityRole).toBe("adjustable");
      return props.accessibilityValue;
    };
    const text = (now: number) => (Platform.OS === "ios" ? { text: `${now} / 3` } : {});
    expect(place()).toEqual({ min: 1, max: 3, now: 1, ...text(1) });
    const adjust = (actionName: string) =>
      fireEvent(grip("Name"), "accessibilityAction", { nativeEvent: { actionName } });
    // There is nowhere to go before the first place.
    await adjust("decrement");
    expect(orders).toEqual([]);
    await adjust("increment");
    // The hidden column keeps its place, as the visible ones pass it.
    expect(orders).toEqual([["moons", "kind", "name", "year"]]);
    expect(place()).toEqual({ min: 1, max: 3, now: 2, ...text(2) });
    expect(focus).toHaveBeenCalledTimes(1);
    await adjust("decrement");
    expect(orders.at(-1)).toEqual(["name", "kind", "moons", "year"]);
  });

  test("into the order the app gives, where it gives one", async () => {
    const { orders } = await shown({ columnOrder: ["moons", "name"], moveColumnLabel: "Shift" });
    expect(named(/^Shift: /)).toEqual([
      "Shift: Moons",
      "Shift: Name",
      "Shift: Kind",
      "Shift: Year",
    ]);
    expect(cellsShown()).toEqual(["95", "Jupiter", "Gas", "12"]);
    await fireEvent(screen.getByLabelText("Shift: Moons"), "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect(orders).toEqual([["name", "moons", "kind", "year"]]);
    // The app has not taken it.
    expect(cellsShown()).toEqual(["95", "Jupiter", "Gas", "12"]);
  });

  test("and stays as it was without one", async () => {
    await shown({ reorderableColumns: false });
    expect(named(/^Move column/)).toEqual([]);
  });
});
