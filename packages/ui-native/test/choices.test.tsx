// The choice fields: options that are grouped or cannot be chosen, the control that takes a choice
// away, and a search the app does itself.

import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { type ReactElement, useState } from "react";
import { AccessibilityInfo } from "react-native";
import {
  Calendar,
  Combobox,
  DatePicker,
  type DateRange,
  DateRangePicker,
  DateTimePicker,
  RadioGroup,
  Select,
  type SelectOption,
  TimePicker,
} from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { show } from "./said.tsx";

// Given out of order: the options of a group are listed together, where its first one is.
const PLACES: SelectOption<string>[] = [
  { value: "anywhere", label: "Anywhere" },
  { value: "seoul", label: "Seoul", group: "Asia" },
  { value: "berlin", label: "Berlin", group: "Europe" },
  { value: "osaka", label: "Osaka", group: "Asia", disabled: true },
  { value: "busan", label: "Busan", group: "Asia" },
];

const nothing = () => {};
const draw = (element: ReactElement) => show(element, DEFAULT_LABELS);

/** The open list. React Native's ScrollView is no element of its own for a screen reader. */
const list = () => {
  const found = screen.getAllByLabelText(/./).find(({ props }) => props.role === "list");
  if (!found) throw new Error("no list is open");
  return found;
};

/** What the open sheet lists, in order, with `# ` before the name of a group. */
const listed = () =>
  within(list())
    .getAllByText(/./)
    .map((text) => {
      const said = text.children.filter((child) => typeof child === "string").join("");
      return text.props.role === "heading" ? `# ${said}` : said;
    });

const option = (name: string, role: "button" | "checkbox" = "button") =>
  within(list()).getByRole(role, { name });

const field = (label: string) => screen.getByLabelText(label);

/** The search field of a Combobox's open sheet. */
const search = (placeholder = "Search") => screen.getByPlaceholderText(placeholder);

/** The frame in which what follows a press is done, such as handing on a screen reader's place. */
const nextFrame = () =>
  act(async () => {
    jest.advanceTimersByTime(16);
  });

describe("options in groups", () => {
  // behavior: Select.groupsOptions
  test("a Select lists the options of a group together, under a heading with its name", async () => {
    await draw(<Select label="Place" options={PLACES} onChange={nothing} defaultOpen />);
    expect(listed()).toEqual([
      "Anywhere",
      "# Asia",
      "Seoul",
      "Osaka",
      "Busan",
      "# Europe",
      "Berlin",
    ]);
  });

  test("a Select of several reports them in the order they are listed", async () => {
    const onValuesChange = jest.fn();
    await draw(
      <Select
        label="Places"
        options={PLACES}
        multiple
        values={["berlin"]}
        onValuesChange={onValuesChange}
        defaultOpen
      />,
    );
    await fireEvent.press(option("Busan", "checkbox"));
    expect(onValuesChange).toHaveBeenCalledWith(["busan", "berlin"]);
  });

  test("a list long enough to draw only the rows in sight names its groups too", async () => {
    const many = Array.from({ length: 200 }, (_, index) => ({
      value: `${index}`,
      label: `Place ${index}`,
      group: index % 2 === 0 ? "Even" : "Odd",
    }));
    await draw(<Select label="Place" options={many} onChange={nothing} defaultOpen />);
    const rows = listed();
    expect(rows.slice(0, 3)).toEqual(["# Even", "Place 0", "Place 2"]);
    expect(rows.length).toBeLessThan(many.length);
  });

  // behavior: Combobox.groupsOptions
  test("a Combobox keeps the groups as typing narrows them", async () => {
    await draw(
      <Combobox
        label="Office"
        placeholder="Search"
        options={PLACES}
        onChange={nothing}
        defaultOpen
      />,
    );
    await fireEvent.changeText(search(), "b");
    expect(listed()).toEqual(["# Europe", "Berlin", "# Asia", "Busan"]);
  });
});

describe("options that cannot be chosen", () => {
  // behavior: Select.skipsDisabledOptions
  test("a Select says so, and does not choose one that is pressed", async () => {
    const onChange = jest.fn();
    await draw(<Select label="Place" options={PLACES} onChange={onChange} defaultOpen />);
    expect(option("Osaka")).toBeDisabled();
    expect(option("Seoul")).toBeEnabled();
    await fireEvent.press(option("Osaka"));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(option("Busan"));
    expect(onChange.mock.calls).toEqual([["busan"]]);
  });

  // behavior: Combobox.skipsDisabledOptions
  test("the keyboard's search key takes the first match that can be chosen", async () => {
    const onChange = jest.fn();
    await draw(
      <Combobox
        label="Office"
        placeholder="Search"
        options={PLACES}
        onChange={onChange}
        defaultOpen
      />,
    );
    await fireEvent.changeText(search(), "osa");
    expect(option("Osaka")).toBeDisabled();
    await fireEvent.press(option("Osaka"));
    await fireEvent(search(), "submitEditing");
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.changeText(search(), "sa");
    expect(listed()).toEqual(["# Asia", "Osaka", "Busan"]);
    await fireEvent(search(), "submitEditing");
    expect(onChange.mock.calls).toEqual([["busan"]]);
  });

  // behavior: RadioGroup.skipsDisabledOptions
  test("a RadioGroup says so, and does not choose one that is pressed", async () => {
    const onChange = jest.fn();
    await draw(<RadioGroup label="Destination" options={PLACES} onChange={onChange} />);
    const radio = (name: string) => screen.getByRole("radio", { name });
    expect(radio("Osaka")).toBeDisabled();
    expect(radio("Berlin")).toBeEnabled();
    await fireEvent.press(radio("Osaka"));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(radio("Berlin"));
    expect(onChange.mock.calls).toEqual([["berlin"]]);
  });
});

/** A field whose choice an app keeps, with what it told of the choice being taken away. */
function Kept<Value>({
  start,
  onClear,
  children,
}: {
  start: Value | undefined;
  onClear: () => void;
  children: (
    value: Value | undefined,
    set: (value: Value) => void,
    clear: () => void,
  ) => ReactElement;
}) {
  const [value, setValue] = useState<Value | undefined>(start);
  return children(value, setValue, () => {
    onClear();
    setValue(undefined);
  });
}

const stay: DateRange = { start: "2026-03-10", end: "2026-03-12" };

/** Each field with a choice in it and without one. */
const CLEARABLE: Record<string, (disabled: boolean, onClear: () => void) => ReactElement> = {
  // behavior: Select.clears
  Select: (disabled, onClear) => (
    <Kept start="seoul" onClear={onClear}>
      {(value, onChange, clear) => (
        <Select
          label="Plan"
          options={PLACES}
          {...{ value, onChange, disabled }}
          clearable
          onClear={clear}
        />
      )}
    </Kept>
  ),
  // behavior: Combobox.clears
  Combobox: (disabled, onClear) => (
    <Kept start="seoul" onClear={onClear}>
      {(value, onChange, clear) => (
        <Combobox
          label="Plan"
          options={PLACES}
          {...{ value, onChange, disabled }}
          clearable
          onClear={clear}
        />
      )}
    </Kept>
  ),
  // behavior: DatePicker.clears
  DatePicker: (disabled, onClear) => (
    <Kept start="2026-03-10" onClear={onClear}>
      {(value, onChange, clear) => (
        <DatePicker label="Plan" {...{ value, onChange, disabled }} clearable onClear={clear} />
      )}
    </Kept>
  ),
  // behavior: DateRangePicker.clears
  DateRangePicker: (disabled, onClear) => (
    <Kept start={stay} onClear={onClear}>
      {(value, onChange, clear) => (
        <DateRangePicker
          label="Plan"
          {...{ value, onChange, disabled }}
          clearable
          onClear={clear}
        />
      )}
    </Kept>
  ),
  // behavior: TimePicker.clears
  TimePicker: (disabled, onClear) => (
    <Kept start="09:30" onClear={onClear}>
      {(value, onChange, clear) => (
        <TimePicker label="Plan" {...{ value, onChange, disabled }} clearable onClear={clear} />
      )}
    </Kept>
  ),
};

describe("a day that is unavailable", () => {
  const isBooked = (day: string) => day === "2026-03-18";
  const day = (number: number) =>
    screen.getByRole("button", { name: new RegExp(`March ${number}, 2026`) });
  const disabled = (number: number) => day(number).props.accessibilityState.disabled;

  // behavior: Calendar.keepsUnavailableDays
  test("a calendar shows it disabled, and a press does not choose it", async () => {
    const onChange = jest.fn();
    await draw(
      <Calendar
        label="Visit"
        value="2026-03-17"
        isDateUnavailable={isBooked}
        onChange={onChange}
      />,
    );
    expect([17, 18, 19].map(disabled)).toEqual([false, true, false]);
    await fireEvent.press(day(18));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(day(19));
    expect(onChange).toHaveBeenCalledWith("2026-03-19");
  });

  // behavior: DatePicker.keepsUnavailableDays
  test("so does the calendar of a field", async () => {
    const onChange = jest.fn();
    await draw(
      <DatePicker
        label="Due"
        value="2026-03-17"
        isDateUnavailable={isBooked}
        onChange={onChange}
        defaultOpen
      />,
    );
    expect([17, 18, 19].map(disabled)).toEqual([false, true, false]);
    await fireEvent.press(day(18));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(day(19));
    expect(onChange).toHaveBeenCalledWith("2026-03-19");
  });

  // behavior: DateRangePicker.keepsUnavailableDays
  test("no range holds it", async () => {
    const onChange = jest.fn();
    await draw(
      <DateRangePicker
        label="Stay"
        min="2026-03-01"
        max="2026-03-31"
        isDateUnavailable={isBooked}
        onChange={onChange}
        defaultOpen
      />,
    );
    expect([16, 17, 18, 19].map(disabled)).toEqual([false, false, true, false]);
    await fireEvent.press(day(16));
    expect([12, 17, 18, 19, 31].map(disabled)).toEqual([false, false, true, true, true]);
    await fireEvent.press(day(20));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(day(17));
    expect(onChange).toHaveBeenCalledWith({ start: "2026-03-16", end: "2026-03-17" });
  });
});

describe("the control that takes a day and its time away", () => {
  // behavior: DateTimePicker.clears
  for (const kept of ["the app", "the picker"]) {
    test(`it is in the field of the day alone, where ${kept} keeps them`, async () => {
      const onClear = jest.fn();
      const picker = (
        <Kept<string> start={undefined} onClear={onClear}>
          {(value, set, clear) => (
            <DateTimePicker
              label="Plan"
              placeholder="No day"
              {...(kept === "the app" ? { value } : {})}
              use24Hour
              clearable
              onValueChange={set}
              onClear={clear}
            />
          )}
        </Kept>
      );
      await draw(picker);
      const field = (name: string) => {
        const [found] = screen
          .getAllByLabelText(new RegExp(`${name}$`))
          .filter(({ props }) => props.accessibilityState?.expanded !== undefined);
        if (!found) throw new Error(`no field ${name}`);
        return found;
      };
      const clear = () => screen.queryByRole("button", { name: /^Clear/ });
      const time = () => field("Plan time").props.accessibilityValue?.text;
      expect(clear()).toBeNull();
      await fireEvent.press(field("Plan time"));
      await fireEvent.press(screen.getByText("0:30"));
      expect(time()).toBe("0:30");
      const control = screen.getByRole("button", { name: "Clear Plan date" });
      await fireEvent.press(control);
      await nextFrame();
      expect(onClear).toHaveBeenCalledTimes(1);
      expect(clear()).toBeNull();
      expect(time()).toBeUndefined();
      expect(screen.getByText("No day")).toBeTruthy();
      expect(field("Plan date").props.accessibilityState.expanded).toBe(false);
    });
  }

  test("a disabled one has none", async () => {
    await draw(<DateTimePicker label="Plan" value="2026-03-10T09:30" disabled clearable />);
    expect(screen.queryByRole("button", { name: /^Clear/ })).toBeNull();
  });
});

describe("the control that takes the choice away", () => {
  const clear = () => screen.queryByRole("button", { name: "Clear Plan" });
  /** The field itself, whose name may hold what is chosen. */
  const opener = () => {
    const found = screen
      .getAllByLabelText(/Plan$/)
      .find(({ props }) => props.accessibilityState?.expanded !== undefined);
    if (!found) throw new Error("no field");
    return found;
  };

  for (const [name, draws] of Object.entries(CLEARABLE)) {
    test(`${name}: it goes with the choice, and the field stays closed`, async () => {
      const focused = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent");
      focused.mockClear();
      const onClear = jest.fn();
      await draw(draws(false, onClear));
      const control = clear();
      if (!control) throw new Error("no control");
      await fireEvent.press(control);
      await nextFrame();
      expect(onClear).toHaveBeenCalledTimes(1);
      expect(clear()).toBeNull();
      expect(opener().props.accessibilityState.expanded).toBe(false);
      // A screen reader goes on from the field.
      expect(focused.mock.calls.map(([, event]) => event)).toEqual(["focus"]);
    });

    test(`${name}: a disabled field has none`, async () => {
      await draw(draws(true, nothing));
      expect(opener()).toBeTruthy();
      expect(clear()).toBeNull();
    });
  }

  for (const [name, Field] of [
    ["Select", Select<string>],
    ["Combobox", Combobox<string>],
  ] as const) {
    test(`${name} of several reports none, and then that it was cleared`, async () => {
      const told: unknown[] = [];
      await draw(
        <Field
          label="Plan"
          options={PLACES}
          multiple
          values={["seoul", "busan"]}
          onValuesChange={(values) => told.push(values)}
          clearable
          onClear={() => told.push("cleared")}
        />,
      );
      await fireEvent.press(screen.getByRole("button", { name: "Clear Plan" }));
      expect(told).toEqual([[], "cleared"]);
    });
  }
});

const PEOPLE = ["Ada Lovelace", "Adele Goldberg", "Alan Turing", "Grace Hopper"].map((label) => ({
  value: label.split(" ")[0]?.toLowerCase() ?? "",
  label,
}));

/** An app that searches people itself: it lists one before anything is typed. */
function Owners({ told, answers }: { told: string[]; answers: Record<string, typeof PEOPLE> }) {
  const [typed, setTyped] = useState("");
  const [owner, setOwner] = useState<string>();
  return (
    <Combobox
      label="Owner"
      placeholder="Search"
      options={typed === "" ? PEOPLE.slice(2, 3) : (answers[typed] ?? [])}
      value={owner}
      onChange={setOwner}
      filter={false}
      loading={typed !== "" && !(typed in answers)}
      onQueryChange={(query) => {
        told.push(query);
        setTyped(query);
      }}
    />
  );
}

describe("a search the app does itself", () => {
  // behavior: Combobox.leavesTheSearchToTheApp
  test("lists its answer whatever is typed, says that it waits, and keeps the choice's name", async () => {
    const told: string[] = [];
    const at = (answers: Record<string, typeof PEOPLE>) => <Owners told={told} answers={answers} />;
    await draw(at({}));
    await fireEvent.press(field("Owner"));
    expect(listed()).toEqual(["Alan Turing"]);
    await fireEvent.changeText(search(), "ad");
    expect(screen.getByText("Loading")).toBeTruthy();
    // The same text again is nothing new.
    await fireEvent.changeText(search(), "ad");
    await draw(at({ zz: [] }));
    await fireEvent.press(field("Owner"));
    await fireEvent.changeText(search(), "zz");
    // Nothing waits any more, and nobody was found.
    expect(screen.getByText("No matches")).toBeTruthy();
    expect(told).toEqual(["ad", "zz"]);

    told.length = 0;
    // Neither holds what is typed: the app may search more than their names.
    await draw(at({ math: PEOPLE.slice(0, 2) }));
    await fireEvent.press(field("Owner"));
    await fireEvent.changeText(search(), "math");
    expect(listed()).toEqual(["Ada Lovelace", "Adele Goldberg"]);
    await fireEvent(search(), "submitEditing");
    // Closed, nothing is typed: the app lists one other person, and the field keeps its name.
    expect(told).toEqual(["math", ""]);
    expect(field("Owner").props.accessibilityValue).toEqual({ text: "Ada Lovelace" });
  });

  test("tells that nothing is typed once the sheet closes", async () => {
    const told: string[] = [];
    await draw(
      <Combobox
        label="Owner"
        placeholder="Search"
        options={PEOPLE}
        onChange={nothing}
        defaultOpen
        onQueryChange={(query) => told.push(query)}
      />,
    );
    expect(told).toEqual([]);
    await fireEvent.changeText(search(), "gr");
    expect(listed()).toEqual(["Grace Hopper"]);
    await fireEvent.press(screen.getByLabelText("Close"));
    expect(told).toEqual(["gr", ""]);
  });

  test("tells it where the field is disabled while its sheet is open", async () => {
    const told: string[] = [];
    function Owner() {
      const [disabled, setDisabled] = useState(false);
      return (
        <Combobox
          label="Owner"
          placeholder="Search"
          options={PEOPLE}
          onChange={nothing}
          disabled={disabled}
          defaultOpen
          onQueryChange={(query) => {
            told.push(query);
            // The app locks the field as soon as it hears of this one.
            setDisabled(query === "gr");
          }}
        />
      );
    }
    await draw(<Owner />);
    await fireEvent.changeText(search(), "gr");
    expect(told).toEqual(["gr", ""]);
  });

  test("never drops a chosen one that is no longer listed, and keeps the order of choosing", async () => {
    const reported: string[][] = [];
    function Team() {
      const [typed, setTyped] = useState("");
      const [team, setTeam] = useState<readonly string[]>([]);
      return (
        <Combobox
          label="Team"
          placeholder="Search"
          options={PEOPLE.filter(({ value }) => typed !== "" && value.startsWith(typed))}
          multiple
          values={team}
          onValuesChange={(values) => {
            reported.push(values);
            setTeam(values);
          }}
          filter={false}
          onQueryChange={setTyped}
        />
      );
    }
    await draw(<Team />);
    await fireEvent.press(field("Team"));
    for (const [typed, name] of [
      ["gr", "Grace Hopper"],
      ["ada", "Ada Lovelace"],
      ["al", "Alan Turing"],
    ] as const) {
      await fireEvent.changeText(search(), typed);
      await fireEvent.press(option(name, "checkbox"));
    }
    expect(reported.at(-1)).toEqual(["grace", "ada", "alan"]);
    // Their tags keep their names, and removing one leaves the others.
    await fireEvent.press(screen.getByLabelText("Remove Ada Lovelace"));
    expect(reported.at(-1)).toEqual(["grace", "alan"]);
    expect(screen.getByLabelText("Remove Grace Hopper")).toBeTruthy();
  });
});
