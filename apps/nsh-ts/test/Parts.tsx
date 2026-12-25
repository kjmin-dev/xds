// What the design preview has no place for: a table whose cells are edited, and messages and
// prompts with and without action buttons. `App.test.tsx` opens it.

import { Message, PromptInput, Table } from "@acme/ui-nsh";
import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

function Parts() {
  const names = signal(["Ada", "Grace"]);
  const attached = signal(0);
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
      <Message
        role="assistant"
        content="Branched only"
        branchIndex={0}
        branchCount={2}
        onBranchChange={() => {}}
      />
      <Message
        role="assistant"
        author="Heard"
        content="Copied"
        actions={["copy"]}
        onCopy={() => names.set([])}
      />
      <PromptInput label="Plain prompt" value="" attachLabel="Attach file" onChange={() => {}} />
      <PromptInput
        label="Attachable prompt"
        value=""
        attachable
        attachLabel="Add context"
        onAttach={() => attached.set(attached() + 1)}
        onChange={() => {}}
      />
      <Text>{() => `Attached ${attached()}`}</Text>
    </View>
  );
}

mount(() => (
  <Window id="main" title="Parts" defaultSize={{ width: 1100, height: 760 }}>
    {Parts}
  </Window>
));
