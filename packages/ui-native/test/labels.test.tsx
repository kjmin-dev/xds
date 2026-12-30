// Every label of the contract that a component here uses is read or shown by that component, from
// the app's `Labels`. The components are drawn by React Native itself, and what is checked is what
// reaches the native views.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import {
  AgentApproval,
  AlertDialog,
  AppShell,
  Banner,
  BottomSheet,
  Breadcrumb,
  Button,
  Calendar,
  Carousel,
  CodeBlock,
  ColorPicker,
  Combobox,
  Conversation,
  CopyButton,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  FileUpload,
  FormWizard,
  Lightbox,
  Menu,
  Message,
  NumberField,
  Pagination,
  Popover,
  PromptInput,
  PullToRefresh,
  Reasoning,
  SearchField,
  Select,
  Slider,
  SortableList,
  Sources,
  SplitButton,
  Spoiler,
  StatCard,
  Steps,
  Table,
  TagInput,
  Text,
  TimePicker,
  ToolCall,
  TopBar,
  Tour,
} from "../src/index.ts";
import type { ComponentLabels } from "../src/labels.ts";
import { MARKED, mark, said, settle, show } from "./said.tsx";

type Key = keyof ComponentLabels;
type Scenario = {
  /** The labels it says once it is drawn, and pressed. */
  says: readonly Key[];
  element: ReactElement;
  /** What is pressed first, by its accessible name or its text. */
  press?: string;
  /** What is typed then, in the field that opened. */
  type?: string;
};

const nothing = () => {};
const fruits = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
];
const slides = [
  { id: "a", label: "A", content: <Text>A</Text> },
  { id: "b", label: "B", content: <Text>B</Text> },
  { id: "c", label: "C", content: <Text>C</Text> },
];
const steps = [
  { id: "a", title: "A" },
  { id: "b", title: "B", optional: true },
  { id: "c", title: "C" },
];
const stops = steps.map(({ id, title }) => ({ id, title, description: title }));
const photos = slides.map(({ id, label }) => ({ id, alt: label, src: `https://x.test/${id}` }));
const columns = [
  { key: "name", label: "Name", sortable: true },
  { key: "size", label: "Size", sortable: true },
];
const rows = [
  { id: "1", cells: ["Ada", "1"], details: "First" },
  { id: "2", cells: ["Bob", "2"], details: "Second" },
];
const wizard = { label: "Setup", steps, onStepChange: nothing };
const tour = { open: true, steps: stops, onStepChange: nothing };

const SCENARIOS: Record<string, readonly Scenario[]> = {
  AgentApproval: [
    {
      says: ["approve", "edit", "reject", "riskLow"],
      element: (
        <AgentApproval
          title="Run"
          tone="low"
          onApprove={nothing}
          onEdit={nothing}
          onReject={nothing}
        />
      ),
    },
    { says: ["riskMedium"], element: <AgentApproval title="Run" tone="medium" /> },
    { says: ["riskHigh"], element: <AgentApproval title="Run" tone="high" /> },
    { says: ["approved"], element: <AgentApproval title="Run" status="approved" /> },
    { says: ["rejected"], element: <AgentApproval title="Run" status="rejected" /> },
    { says: ["edited"], element: <AgentApproval title="Run" status="edited" /> },
  ],
  AlertDialog: [{ says: ["cancel", "confirm"], element: <AlertDialog open title="Delete?" /> }],
  AppShell: [
    {
      says: ["navigation"],
      element: (
        <AppShell sizeClass="compact" drawer={<Text>Places</Text>} drawerOpen>
          <Text>Page</Text>
        </AppShell>
      ),
    },
  ],
  Banner: [{ says: ["dismiss"], element: <Banner onDismiss={nothing}>Saved</Banner> }],
  BottomSheet: [
    {
      says: ["close"],
      element: (
        <BottomSheet open onClose={nothing} title="Sheet">
          <Text>Content</Text>
        </BottomSheet>
      ),
    },
  ],
  Breadcrumb: [{ says: ["breadcrumb"], element: <Breadcrumb items={[{ label: "Home" }]} /> }],
  Calendar: [
    {
      says: ["nextMonth", "previousMonth"],
      element: <Calendar label="Day" value="2026-03-10" />,
    },
  ],
  Carousel: [
    {
      says: ["nextSlide", "previousSlide"],
      element: <Carousel label="Photos" items={slides} index={1} />,
    },
  ],
  CodeBlock: [
    { says: ["copy"], element: <CodeBlock code="x" copyable onCopy={nothing} /> },
    {
      says: ["copied"],
      element: <CodeBlock code="x" copyable onCopy={nothing} />,
      press: mark("copy"),
    },
  ],
  ColorPicker: [
    {
      says: ["colorArea", "hexColor", "hue"],
      element: <ColorPicker label="Accent" value="#4f46e5" />,
      press: "Accent",
    },
  ],
  Combobox: [
    {
      says: ["removeItem"],
      element: (
        <Combobox
          label="Fruit"
          multiple
          options={fruits}
          values={["apple"]}
          onValuesChange={nothing}
        />
      ),
    },
    {
      says: ["noMatches"],
      element: <Combobox label="Fruit" options={[]} onChange={nothing} />,
      press: "Fruit",
    },
    {
      says: ["createOption"],
      element: (
        <Combobox
          label="Fruit"
          placeholder="Search"
          options={fruits}
          onChange={nothing}
          onCreate={nothing}
        />
      ),
      press: "Fruit",
      type: "Plum",
    },
    {
      says: ["stateLoading"],
      element: <Combobox label="Fruit" options={[]} onChange={nothing} loading />,
      press: "Fruit",
    },
    {
      says: ["clear"],
      element: (
        <Combobox label="Fruit" options={fruits} value="apple" onChange={nothing} clearable />
      ),
    },
  ],
  Conversation: [
    {
      says: ["jumpToLatest"],
      element: (
        <Conversation label="Chat" atBottom={false}>
          <Text>Hello</Text>
        </Conversation>
      ),
    },
  ],
  CopyButton: [
    { says: ["copy"], element: <CopyButton value="x" onCopy={nothing} /> },
    {
      says: ["copied"],
      element: <CopyButton value="x" onCopy={nothing} />,
      press: mark("copy"),
    },
  ],
  DatePicker: [
    {
      says: ["close", "nextMonth", "previousMonth"],
      element: <DatePicker label="Day" value="2026-03-10" onChange={nothing} defaultOpen />,
    },
    {
      says: ["clear"],
      element: <DatePicker label="Day" value="2026-03-10" onChange={nothing} clearable />,
    },
  ],
  DateRangePicker: [
    {
      says: ["clear"],
      element: (
        <DateRangePicker
          label="Stay"
          value={{ start: "2026-03-10", end: "2026-03-12" }}
          onChange={nothing}
          clearable
        />
      ),
    },
    {
      says: ["close", "done", "end", "start"],
      element: (
        <DateRangePicker
          label="Stay"
          value={{ start: "2026-03-10", end: "2026-03-12" }}
          onChange={nothing}
          defaultOpen
        />
      ),
    },
  ],
  DateTimePicker: [
    {
      says: ["dateField", "timeField"],
      element: <DateTimePicker label="Publish" value="2026-03-10T09:00" />,
    },
  ],
  FileUpload: [
    {
      says: ["browseFiles", "removeItem"],
      element: <FileUpload label="Files" files={[{ name: "notes.txt", size: 12 }]} />,
    },
    {
      says: ["statusSuccess", "statusError"],
      element: (
        <FileUpload
          label="Files"
          files={[
            { name: "notes.txt", status: "uploaded" },
            { name: "scan.tiff", status: "failed" },
          ]}
        />
      ),
    },
  ],
  FormWizard: [
    {
      says: ["next", "optional", "stepProgress"],
      element: <FormWizard {...wizard} currentStep={0} />,
    },
    { says: ["back"], element: <FormWizard {...wizard} currentStep={1} /> },
    { says: ["complete"], element: <FormWizard {...wizard} currentStep={2} /> },
  ],
  Lightbox: [
    {
      says: ["close", "nextSlide", "previousSlide", "zoom"],
      element: <Lightbox open items={photos} index={1} />,
    },
  ],
  Menu: [
    {
      says: ["close"],
      element: (
        <Menu
          label="Actions"
          trigger={<Button label="Open" />}
          items={[{ label: "Rename", onSelect: nothing }]}
          defaultOpen
        />
      ),
    },
    {
      says: ["back"],
      element: (
        <Menu
          label="Actions"
          trigger={<Button label="Open" />}
          items={[{ label: "More", items: [{ label: "Rename", onSelect: nothing }] }]}
          defaultOpen
        />
      ),
      press: "More",
    },
  ],
  Message: [
    { says: ["user"], element: <Message role="user" content="Hi" /> },
    { says: ["system"], element: <Message role="system" content="Hi" /> },
    {
      says: [
        "assistant",
        "copy",
        "helpful",
        "nextBranch",
        "notHelpful",
        "previousBranch",
        "regenerate",
      ],
      element: (
        <Message
          role="assistant"
          content="Hi"
          branchIndex={1}
          branchCount={3}
          onBranchChange={nothing}
          onCopy={nothing}
          onRegenerate={nothing}
          onFeedback={nothing}
        />
      ),
    },
  ],
  NumberField: [
    {
      says: ["decrement", "increment"],
      element: <NumberField label="Amount" value={3} onChange={nothing} />,
    },
  ],
  Pagination: [
    {
      says: ["nextPage", "pagination", "previousPage"],
      element: <Pagination count={5} value={3} onChange={nothing} />,
    },
  ],
  Popover: [
    {
      says: ["close"],
      element: (
        <Popover title="Details" trigger={<Button label="Open" />} defaultOpen>
          <Text>Edited</Text>
        </Popover>
      ),
    },
  ],
  PromptInput: [
    {
      says: ["attach", "model", "removeItem", "send"],
      element: (
        <PromptInput
          label="Prompt"
          value="Hi"
          models={fruits}
          model="apple"
          attachments={[{ id: "a", label: "notes.txt" }]}
          onAttach={nothing}
          onRemoveAttachment={nothing}
          onSubmit={nothing}
        />
      ),
    },
    {
      says: ["stop"],
      element: <PromptInput label="Prompt" value="" streaming onStop={nothing} />,
    },
  ],
  PullToRefresh: [
    {
      says: ["refresh"],
      element: (
        <PullToRefresh refreshing onRefresh={nothing}>
          <Text>Rows</Text>
        </PullToRefresh>
      ),
    },
  ],
  Reasoning: [
    {
      says: ["reasoning", "statusPending", "statusRunning", "statusSuccess"],
      element: (
        <Reasoning
          open
          steps={[
            { id: "a", label: "Read", status: "done" },
            { id: "b", label: "Think", status: "running" },
            { id: "c", label: "Write", status: "pending" },
          ]}
        />
      ),
    },
  ],
  SearchField: [
    { says: ["clear"], element: <SearchField label="Search" value="Ada" onChange={nothing} /> },
  ],
  Select: [
    {
      says: ["close"],
      element: <Select label="Fruit" options={fruits} onChange={nothing} defaultOpen />,
    },
    {
      says: ["clear"],
      element: <Select label="Fruit" options={fruits} value="apple" onChange={nothing} clearable />,
    },
  ],
  Slider: [
    {
      says: ["end", "start"],
      element: <Slider label="Price" range values={[20, 80]} onValuesChange={nothing} />,
    },
  ],
  SortableList: [
    {
      says: ["moveDown", "moveUp"],
      element: (
        <SortableList label="Order" items={slides.map(({ id, label }) => ({ id, label }))} />
      ),
    },
  ],
  Sources: [
    {
      says: ["preview", "sources"],
      element: (
        <Sources
          label=""
          items={[{ id: "a", title: "Report", url: "https://x.test", snippet: "Growth" }]}
        />
      ),
    },
  ],
  SplitButton: [
    {
      says: ["moreActions"],
      element: <SplitButton label="Save" items={[{ id: "as", label: "Save as" }]} />,
    },
  ],
  Spoiler: [
    {
      says: ["showLess"],
      element: (
        <Spoiler label="Story" expanded>
          <Text>Once</Text>
        </Spoiler>
      ),
    },
    {
      says: ["showMore"],
      element: (
        <Spoiler label="Story" expanded={false}>
          <Text>Once</Text>
        </Spoiler>
      ),
    },
  ],
  StatCard: [
    { says: ["trend"], element: <StatCard label="Revenue" value="3" sparkline={[1, 2, 3]} /> },
  ],
  Steps: [
    {
      says: ["stepCompleted"],
      element: (
        <Steps
          label="Setup"
          value="b"
          steps={[
            { value: "a", label: "A", completed: true },
            { value: "b", label: "B" },
          ]}
        />
      ),
    },
  ],
  Table: [
    {
      says: [
        "collapseRow",
        "columns",
        "expandRow",
        "filterColumn",
        "moveColumn",
        "selectAll",
        "selectRow",
        "sortedAscending",
      ],
      element: (
        <Table
          label="Files"
          columns={columns}
          rows={rows}
          sort={{ column: "name", direction: "ascending" }}
          onSortChange={nothing}
          selectable
          expandable
          expandedRows={["1"]}
          filterable
          columnToggle
          reorderableColumns
        />
      ),
    },
    {
      says: ["editCell", "sortedDescending"],
      element: (
        <Table
          label="Files"
          columns={columns}
          rows={rows}
          sort={{ column: "name", direction: "descending" }}
          onSortChange={nothing}
          editable
          onCellEdit={nothing}
        />
      ),
    },
  ],
  TagInput: [{ says: ["removeItem"], element: <TagInput label="Tags" values={["rust"]} /> }],
  TimePicker: [
    {
      says: ["clear"],
      element: <TimePicker label="Time" value="09:00" onChange={nothing} clearable />,
    },
  ],
  ToolCall: [
    {
      says: ["statusSuccess", "toolInput", "toolOutput"],
      element: <ToolCall name="search" status="success" input="a" output="b" open />,
    },
    { says: ["statusError"], element: <ToolCall name="search" status="error" /> },
    { says: ["statusPending"], element: <ToolCall name="search" status="pending" /> },
    { says: ["statusRunning"], element: <ToolCall name="search" status="running" /> },
  ],
  TopBar: [{ says: ["back"], element: <TopBar title="Page" onBack={nothing} /> }],
  Tour: [
    { says: ["next", "skip", "stepProgress"], element: <Tour {...tour} currentStep={0} /> },
    { says: ["back"], element: <Tour {...tour} currentStep={1} /> },
    { says: ["finish"], element: <Tour {...tour} currentStep={2} /> },
  ],
};

const PLACEHOLDER = "the field stays empty without a placeholder, as the contract says";
/** The labels the contract gives a component that it does not take here, and why. */
const ELSEWHERE: Record<string, string> = {
  "Accordion.stateCollapsed": "the platform says it, from `accessibilityState.expanded`",
  "Accordion.stateExpanded": "the platform says it, from `accessibilityState.expanded`",
  "AgentApproval.statusPending": "a request that waits shows its risk",
  "Button.stateLoading": "the platform says it, from `accessibilityState.busy`",
  "Combobox.choose": PLACEHOLDER,
  "DatePicker.choose": PLACEHOLDER,
  "DateRangePicker.choose": PLACEHOLDER,
  "DateRangePicker.nextMonth": "the months scroll",
  "DateRangePicker.previousMonth": "the months scroll",
  "DateTimePicker.choose": PLACEHOLDER,
  "Dialog.close": "it has no close button: its actions close it",
  "FileUpload.dropFiles": "a finger has nothing to drop",
  "IconButton.stateLoading": "the platform says it, from `accessibilityState.busy`",
  "Menu.stateSelected": "the platform says it, from `accessibilityState.selected`",
  "NativeSelect.choose": PLACEHOLDER,
  "PinInput.pinDigit": "it is one text field, named by its label",
  "Select.choose": PLACEHOLDER,
  "Table.cancel": "an edited cell has no button for it: Escape cancels the edit",
  "Table.resizeColumn": "a finger does not resize a column",
  "TimePicker.choose": PLACEHOLDER,
};

const contract = JSON.parse(
  readFileSync(join(__dirname, "../../../design/components.json"), "utf8"),
) as {
  labels: Record<string, string | { components: string[] }>;
  components: { name: string; clients: Record<string, unknown> }[];
};

test("every label the contract gives a component here is said by it, or has a reason not to be", () => {
  const here = new Set(
    contract.components
      .filter(({ clients }) => "mobile-react-native" in clients)
      .map(({ name }) => name),
  );
  const given = Object.entries(contract.labels).flatMap(([key, label]) =>
    typeof label === "string"
      ? []
      : label.components.filter((name) => here.has(name)).map((name) => `${name}.${key}`),
  );
  const tested = Object.entries(SCENARIOS).flatMap(([name, scenarios]) =>
    scenarios.flatMap(({ says }) => says.map((key) => `${name}.${key}`)),
  );
  expect([...new Set([...tested, ...Object.keys(ELSEWHERE)])].toSorted()).toEqual(given.toSorted());
  expect(tested.filter((pair) => pair in ELSEWHERE)).toEqual([]);
});

describe("a component takes the names of its parts from Labels", () => {
  for (const [name, scenarios] of Object.entries(SCENARIOS)) {
    for (const { says, element, press, type } of scenarios) {
      test(`${name}: ${says.join(", ")}`, async () => {
        await show(element);
        await settle();
        if (press !== undefined) {
          await fireEvent.press(screen.queryByLabelText(press) ?? screen.getByText(press));
        }
        if (type !== undefined) {
          await fireEvent.changeText(screen.getByPlaceholderText("Search"), type);
        }
        const all = said();
        const missing = says.filter((key) => !all.some((text) => text.includes(mark(key))));
        expect({ missing, all: missing.length > 0 ? all : [] }).toEqual({ missing: [], all: [] });
      });
    }
  }
});

test("a name that holds the app's own label puts it in its place", async () => {
  await show(
    <>
      <DateTimePicker label="Publish" value="2026-03-10T09:00" />
      <StatCard label="Revenue" value="3" sparkline={[1, 2, 3]} />
      <TagInput label="Tags" values={["rust"]} />
    </>,
    {
      ...MARKED,
      dateField: "Tag von {name}",
      timeField: "Zeit von {name}",
      trend: "{name}: Trend",
    },
  );
  const all = said();
  expect(all).toEqual(
    expect.arrayContaining([
      "Tag von Publish",
      "Zeit von Publish",
      "Revenue: Trend",
      `${mark("removeItem")} rust`,
    ]),
  );
  // The size of a DateTimePicker was once a part of its name.
  expect(all.filter((text) => /\((sm|md)\)/.test(text))).toEqual([]);
});
