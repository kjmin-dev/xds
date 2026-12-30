// A table whose app keeps the order of its columns, and one that keeps it itself.
// `App.test.tsx` opens it.

import { Table } from "@acme/ui-nsh";
import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

const COLUMNS = [
  { id: "name", label: "Name" },
  { id: "kind", label: "Kind" },
  { id: "moons", label: "Moons", numeric: true },
];
const ROWS = [{ id: "jupiter", cells: ["Jupiter", "Gas", "95"] }];

function Columns() {
  const order = signal(["kind"]);
  const heard = signal<string[]>([]);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Table
        label="Kept by the app"
        reorderableColumns
        moveColumnLabel="Given"
        columns={COLUMNS}
        rows={ROWS}
        columnOrder={order()}
        onColumnOrderChange={(event) => order.set(event.value)}
      />
      <Text>{() => `Given ${order().join(" ")}`}</Text>
      <Table
        label="Kept by the table"
        reorderableColumns
        moveColumnLabel="Own"
        columns={COLUMNS}
        rows={ROWS}
        onColumnOrderChange={(event) => heard.set(event.value)}
      />
      <Text>{() => `Own ${heard().join(" ")}`}</Text>
    </View>
  );
}

mount(() => (
  <Window id="main" title="Columns" defaultSize={{ width: 900, height: 600 }}>
    {Columns}
  </Window>
));
