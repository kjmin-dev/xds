// What the design preview has no place for: a table whose cells are edited, and messages with
// and without handlers. `App.test.tsx` opens it.

import { Message, Table } from "@acme/ui-nsh";
import { mount, signal, View } from "nsh";
import { Window } from "nsh/desktop";

function Parts() {
  const names = signal(["Ada", "Grace"]);
  return (
    <View style={{ flex: 1, width: "100%" }}>
      <Table
        label="People"
        editable
        columns={[
          { id: "name", label: "Name", filterable: true },
          { id: "id", label: "Id", editable: false },
        ]}
        rows={names().map((name, index) => ({ id: `${index}`, cells: [name, `#${index}`] }))}
        onCellEdit={(event) =>
          names.set(
            names().map((name, index) =>
              `${index}` === event.value.rowId ? event.value.value : name,
            ),
          )
        }
      />
      <Message role="assistant" content="Nobody listens" />
      <Message role="assistant" author="Heard" content="Copied" onCopy={() => names.set([])} />
    </View>
  );
}

mount(() => (
  <Window id="main" title="Parts" defaultSize={{ width: 1100, height: 760 }}>
    {Parts}
  </Window>
));
