// What an app may do as something that covers the screen closes: open another. iOS shows one
// window at a time from a screen, and refuses the next one without a word (`phone.tsx`).

import { describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { type ReactNode, useState } from "react";
import { Text } from "react-native";
import {
  AcmeTheme,
  AppShell,
  BottomSheet,
  Button,
  Combobox,
  DatePicker,
  Dialog,
  NativeSelect,
  Select,
  TimePicker,
  Tour,
} from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { finger, frames, isOnScreen, phone, press, windows } from "./phone.tsx";
import { show } from "./said.tsx";

jest.mock("react-native/Libraries/Modal/Modal", () =>
  jest.requireActual("react-native/Libraries/Modal/Modal"),
);

const PLACES = [
  { value: "seoul", label: "Seoul" },
  { value: "busan", label: "Busan" },
];
const nothing = () => {};

/** Something that closes, beside a dialog that the same press opens. */
function Then({ children }: { children: (next: () => void, asked: boolean) => ReactNode }) {
  const [asked, setAsked] = useState(false);
  return (
    <>
      <Dialog open={asked} onClose={() => setAsked(false)} title="Sure?" />
      {children(() => setAsked(true), asked)}
    </>
  );
}

type Closes = {
  /** What is pressed to open it, or nothing where it is open from the start. */
  opens?: string | undefined;
  /** What is pressed in it, which closes it and opens the dialog. */
  presses: string;
  draws: (next: () => void, asked: boolean) => ReactNode;
};

const CLOSING: Record<string, Closes> = {
  Select: {
    opens: "Plan",
    presses: "Busan",
    draws: (next) => <Select label="Plan" options={PLACES} value="seoul" onChange={next} />,
  },
  NativeSelect: {
    opens: "Plan",
    presses: "Busan",
    draws: (next) => <NativeSelect label="Plan" options={PLACES} value="seoul" onChange={next} />,
  },
  Combobox: {
    opens: "Plan",
    presses: "Busan",
    draws: (next) => <Combobox label="Plan" options={PLACES} value="seoul" onChange={next} />,
  },
  DatePicker: {
    opens: "Plan",
    presses: "17",
    draws: (next) => <DatePicker label="Plan" value="2026-03-10" onChange={next} />,
  },
  TimePicker: {
    opens: "Plan",
    presses: "10:00 AM",
    draws: (next) => <TimePicker label="Plan" value="09:30" locale="en-US" onChange={next} />,
  },
  "a BottomSheet of the app's": {
    presses: "Delete",
    draws: (next, asked) => (
      <BottomSheet open={!asked} onClose={nothing}>
        <Button label="Delete" onPress={next} />
      </BottomSheet>
    ),
  },
  "a Dialog of the app's": {
    presses: "Delete",
    draws: (next, asked) => (
      <Dialog
        open={!asked}
        onClose={nothing}
        title="Delete it?"
        actions={<Button label="Delete" onPress={next} />}
      />
    ),
  },
  "the drawer of an AppShell": {
    presses: "Delete",
    draws: (next, asked) => (
      <AppShell
        title="Files"
        drawer={<Button label="Delete" onPress={next} />}
        drawerOpen={!asked}
        onDrawerOpenChange={nothing}
      >
        <Text>Page</Text>
      </AppShell>
    ),
  },
  "the last step of a Tour": {
    presses: DEFAULT_LABELS.finish,
    draws: (next, asked) => (
      <Tour
        open={!asked}
        steps={[{ id: "one", target: "one", title: "Welcome", description: "Where it is" }]}
        currentStep={0}
        onComplete={next}
      />
    ),
  },
};

// behavior: Dialog.waitsForTheLastWindow
describe("a Dialog opened as something else closes comes up once that is gone", () => {
  for (const motion of ["standard", "reduced"] as const) {
    for (const [name, { opens, presses, draws }] of Object.entries(CLOSING)) {
      test(`${name}, with ${motion} motion`, async () => {
        await show(
          <AcmeTheme motion={motion}>
            <Then>{draws}</Then>
          </AcmeTheme>,
          DEFAULT_LABELS,
        );
        await frames();
        if (opens) {
          const fields = screen.getAllByLabelText(new RegExp(`${opens}$`));
          const field = fields.find(({ props }) => props.accessibilityState?.expanded === false);
          if (!field) throw new Error("no field");
          await finger().press(field);
          await frames();
        }
        expect(isOnScreen("Sure?")).toBe(false);
        await press(presses);
        await frames();
        expect(phone.refused).toEqual([]);
        expect(isOnScreen("Sure?")).toBe(true);
        expect(windows()).toHaveLength(1);
      });
    }
  }
});
