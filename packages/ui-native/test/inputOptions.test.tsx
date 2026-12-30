// What a field can be told beside its value: that its text is only to be read, that a change of a
// slider is over, and that what is typed may become an option.

import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, within } from "@testing-library/react-native";
import { useState } from "react";
import {
  Checkbox,
  Combobox,
  SearchField,
  type SelectOption,
  Slider,
  TextField,
} from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { show } from "./said.tsx";

const nothing = () => {};

describe("a read-only field", () => {
  // behavior: TextField.keepsReadOnlyText
  // behavior: SearchField.keepsReadOnlyText
  test("takes the focus without a keyboard, and nothing changes its text", async () => {
    const onChange = jest.fn();
    await show(
      <>
        <TextField label="Id" value="ws-7" onChange={onChange} readOnly />
        <TextField label="Notes" value="Long" onChange={onChange} readOnly multiline />
        <SearchField label="Query" value="Ada" onChange={onChange} readOnly />
        <TextField label="Name" value="Ada" onChange={onChange} />
      </>,
      DEFAULT_LABELS,
    );
    for (const name of ["Id", "Notes", "Query"]) {
      const input = screen.getByLabelText(name);
      // On, where React Native's own `readOnly` would take the focus and the selection too.
      expect(input.props.editable).toBe(true);
      expect(input.props.showSoftInputOnFocus).toBe(false);
      const { value } = input.props as { value: string };
      // What a hardware keyboard puts in the native field is not told to the app.
      await fireEvent.changeText(input, `${value}!`);
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.getByLabelText(name).props.value).toBe(value);
    }
    // Nothing to empty it with.
    expect(screen.queryByLabelText("Clear")).toBeNull();
    const name = screen.getByLabelText("Name");
    expect(name.props.showSoftInputOnFocus).not.toBe(false);
    await fireEvent.changeText(name, "Ada!");
    expect(onChange.mock.calls).toEqual([["Ada!"]]);
  });
});

/** A finger on a slider, as React Native tells a responder of it. */
const touch = (from: number, to: number, time: number) => ({
  nativeEvent: { locationX: to, pageX: to, pageY: 0, touches: [], timestamp: time },
  touchHistory: {
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: time,
    touchBank: [
      {
        touchActive: true,
        startPageX: from,
        startPageY: 0,
        startTimeStamp: 1,
        currentPageX: to,
        currentPageY: 0,
        currentTimeStamp: time,
        previousPageX: from,
        previousPageY: 0,
        previousTimeStamp: 1,
      },
    ],
  },
});

/** The part of a slider that takes the touches: 100 points between the ends of the thumb's way. */
async function area(label: string) {
  let node = screen.getByLabelText(label);
  while (node.props.onResponderGrant === undefined) {
    if (!node.parent) throw new Error(`no part of ${label} takes a touch`);
    node = node.parent;
  }
  await fireEvent(node, "layout", { nativeEvent: { layout: { width: 128, height: 44 } } });
  return node;
}

async function drag(label: string, from: number, to: readonly number[]) {
  const node = await area(label);
  await fireEvent(node, "responderGrant", touch(from, from, 1));
  for (const [index, x] of to.entries()) {
    await fireEvent(node, "responderMove", touch(from, x, index + 2));
  }
  return () => fireEvent(node, "responderRelease", touch(from, to.at(-1) ?? from, 99));
}

describe("the end of a slider's change", () => {
  // behavior: Slider.reportsEnd
  test("is told once, after the last value, and not where nothing changed", async () => {
    const heard: string[] = [];
    // The app gives back what it is told only later, so the slider has the old value till then.
    await show(
      <Slider
        label="Volume"
        value={50}
        onChange={(value) => heard.push(`to ${value}`)}
        onChangeEnd={(value) => heard.push(`end ${value}`)}
      />,
      DEFAULT_LABELS,
    );
    const drop = await drag("Volume", 64, [74, 84]);
    expect(heard).toHaveLength(2);
    expect(heard.join()).not.toContain("end");
    const last = heard.at(-1)?.replace("to", "end");
    await drop();
    expect(heard).toHaveLength(3);
    expect(heard.at(-1)).toBe(last);
  });

  test("comes after each step of a screen reader, and for the bounds of a range", async () => {
    const heard: string[] = [];
    function Price() {
      const [values, setValues] = useState<[number, number]>([20, 80]);
      return (
        <Slider
          label="Price"
          range
          step={10}
          values={values}
          onValuesChange={(next) => {
            setValues(next);
            heard.push(`to ${next.join("-")}`);
          }}
          onValuesChangeEnd={(next) => heard.push(`end ${next.join("-")}`)}
        />
      );
    }
    await show(<Price />, DEFAULT_LABELS);
    const step = (name: string, actionName: string) =>
      fireEvent(screen.getByLabelText(name), "accessibilityAction", {
        nativeEvent: { actionName },
      });
    await step("Price, Start", "increment");
    await step("Price, End", "decrement");
    expect(heard).toEqual(["to 30-80", "end 30-80", "to 30-70", "end 30-70"]);
    heard.length = 0;
    // A press on the thumb where it is moves nothing.
    const drop = await drag("Price, Start", 14 + 30, []);
    await drop();
    expect(heard).toEqual([]);
  });
});

const TOPICS: SelectOption<string>[] = [
  { value: "bug", label: "Bug", group: "Kind" },
  { value: "cafe", label: "Café", group: "Place" },
  { value: "bugle", label: "Bugle", group: "Kind" },
];

const list = () => {
  const found = screen.getAllByLabelText(/./).find(({ props }) => props.role === "list");
  if (!found) throw new Error("no list is open");
  return found;
};

const names = () =>
  within(list())
    .getAllByText(/./)
    .filter((text) => text.props.role !== "heading")
    .map((text) => text.children.filter((child) => typeof child === "string").join(""));

const search = () => screen.getByPlaceholderText("Search");

describe("an option made of what is typed", () => {
  // behavior: Combobox.createsOption
  test("is offered after the matches, and made by a press or the search key", async () => {
    const onCreate = jest.fn();
    const onChange = jest.fn();
    const draw = () =>
      show(
        <Combobox
          label="Label"
          placeholder="Search"
          options={TOPICS}
          value="cafe"
          onChange={onChange}
          onCreate={onCreate}
        />,
        DEFAULT_LABELS,
      );
    await draw();
    await fireEvent.press(screen.getByLabelText("Label"));
    expect(names()).toEqual(["Bug", "Bugle", "Café"]);
    for (const typed of ["bug", " CAFE ", "  "]) {
      await fireEvent.changeText(search(), typed);
      expect(names().join()).not.toContain("Create");
    }
    await fireEvent.changeText(search(), " bu ");
    expect(names()).toEqual(["Bug", "Bugle", 'Create "bu"']);
    await fireEvent.press(within(list()).getByRole("button", { name: 'Create "bu"' }));
    expect(onCreate.mock.calls).toEqual([["bu"]]);
    // It chose nothing, and the sheet went.
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Label")).toBeCollapsed();

    await fireEvent.press(screen.getByLabelText("Label"));
    await fireEvent.changeText(search(), "Chore");
    expect(names()).toEqual(['Create "Chore"']);
    await fireEvent(search(), "submitEditing");
    expect(onCreate.mock.calls).toEqual([["bu"], ["Chore"]]);
  });

  test("leaves the sheet of several open, with nothing typed, and is no box to check", async () => {
    function Topics() {
      const [options, setOptions] = useState(TOPICS);
      const [values, setValues] = useState<readonly string[]>(["bug"]);
      return (
        <Combobox
          label="Topics"
          placeholder="Search"
          options={options}
          multiple
          values={values}
          onValuesChange={setValues}
          onCreate={(name) => {
            setOptions([...options, { value: name, label: name }]);
            setValues([...values, name]);
          }}
          defaultOpen
        />
      );
    }
    await show(<Topics />, DEFAULT_LABELS);
    await fireEvent.changeText(search(), "Go");
    expect(within(list()).queryByRole("checkbox")).toBeNull();
    await fireEvent.press(within(list()).getByRole("button", { name: 'Create "Go"' }));
    expect(search().props.value).toBe("");
    expect(names()).toEqual(["Bug", "Bugle", "Café", "Go"]);
    expect(screen.getByLabelText("Remove Go")).toBeTruthy();
  });

  test("is offered where the app searches, once the options are there", async () => {
    const draw = (loading: boolean) =>
      show(
        <Combobox
          label="Person"
          placeholder="Search"
          options={[{ value: "ada", label: "Ada" }]}
          onChange={nothing}
          onCreate={nothing}
          filter={false}
          loading={loading}
          defaultOpen
        />,
        DEFAULT_LABELS,
      );
    await draw(true);
    await fireEvent.changeText(search(), "Grace");
    expect(names()).toEqual(["Ada"]);
    await screen.unmount();
    await draw(false);
    await fireEvent.changeText(search(), "Grace");
    expect(names()).toEqual(["Ada", 'Create "Grace"']);
  });
});

// behavior: Checkbox.showsMixed
test("an indeterminate checkbox is mixed, and a press asks for the opposite of `checked`", async () => {
  const onChange = jest.fn();
  await show(
    <>
      <Checkbox label="Some" checked={false} indeterminate onChange={onChange} />
      <Checkbox label="All" checked indeterminate onChange={onChange} />
    </>,
    DEFAULT_LABELS,
  );
  for (const name of ["Some", "All"]) {
    const box = screen.getByRole("checkbox", { name });
    expect(box).toBePartiallyChecked();
    await fireEvent.press(box);
  }
  expect(onChange.mock.calls).toEqual([[true], [false]]);
});
