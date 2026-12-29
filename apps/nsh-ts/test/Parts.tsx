// What the design preview has no place for: a table whose cells are edited, messages and prompts
// with and without action buttons, and fields whose app says what it heard. `App.test.tsx` opens it.

import { Message, NumberField, PinInput, PromptInput, Slider, Table } from "@acme/ui-nsh";
import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

function Parts() {
  const names = signal(["Ada", "Grace"]);
  const attached = signal(0);
  const code = signal("");
  const completed = signal(0);
  const age = signal(20);
  const volume = signal(40);
  const kept = signal(40);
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
      <PinInput
        label="Code"
        value={code()}
        onChange={(event) => code.set(event.value)}
        onComplete={() => completed.set(completed() + 1)}
      />
      <Text>{() => `Code ${code()}, completed ${completed()}`}</Text>
      <NumberField
        label="Age"
        min={10}
        max={99}
        value={age()}
        onChange={(event) => age.set(event.value)}
      />
      <Text>{() => `Age ${age()}`}</Text>
      <Slider
        label="Volume"
        value={volume()}
        onChange={(event) => volume.set(event.value)}
        onChangeEnd={(event) => kept.set(event.value)}
      />
      <Text>{() => `Volume ${volume()}, kept ${kept()}`}</Text>
    </View>
  );
}

mount(() => (
  <Window id="main" title="Parts" defaultSize={{ width: 1100, height: 760 }}>
    {Parts}
  </Window>
));
