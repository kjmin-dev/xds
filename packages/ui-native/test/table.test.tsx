// What a Table does with the flags of its columns, and with the text of a cell that is edited.

import { describe, expect, test } from "@jest/globals";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { Badge, Button, Table, type TableCellEdit, type TableColumn } from "../src/index.ts";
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
