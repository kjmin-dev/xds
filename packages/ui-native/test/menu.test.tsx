// What an item of a Menu may do: open what covers the screen, as a dialog or another sheet does.
// React Native's own Modal is drawn here, and not its preset's, since when it leaves the screen is
// what counts.

import { describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { type ReactNode, useState } from "react";
import { AccessibilityInfo, Text } from "react-native";
import {
  AcmeTheme,
  AlertDialog,
  BottomSheet,
  Button,
  Dialog,
  Menu,
  SplitButton,
} from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import {
  call,
  finger,
  frame,
  frames,
  type Host,
  isOnScreen,
  phone,
  press,
  windows,
} from "./phone.tsx";
import { show } from "./said.tsx";

jest.mock("react-native/Libraries/Modal/Modal", () =>
  jest.requireActual("react-native/Libraries/Modal/Modal"),
);

const trigger = <Button label="More" />;

function Screen({
  onSelect = () => {},
  children,
  keepsMenu = true,
}: {
  onSelect?: () => void;
  children: (open: boolean) => ReactNode;
  /** Whether the menu is still drawn once its item was chosen, as a deleted row's is not. */
  keepsMenu?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const choose = () => {
    onSelect();
    setOpen(true);
  };
  return (
    <>
      {(keepsMenu || !open) && (
        <Menu label="Actions" trigger={trigger} items={[{ label: "Delete", onSelect: choose }]} />
      )}
      {children(open)}
    </>
  );
}

// behavior: Menu.itemsOpenOverlays
describe("an item opens what covers the screen", () => {
  const overlays: [string, (open: boolean) => ReactNode][] = [
    ["Dialog", (open) => <Dialog open={open} onClose={() => {}} title="Sure?" />],
    ["AlertDialog", (open) => <AlertDialog open={open} title="Sure?" />],
    [
      "BottomSheet",
      (open) => (
        <BottomSheet open={open} onClose={() => {}}>
          <Text>Sure?</Text>
        </BottomSheet>
      ),
    ],
  ];
  for (const motion of ["standard", "reduced"] as const) {
    for (const [name, overlay] of overlays) {
      test(`${name}, with ${motion} motion`, async () => {
        const onSelect = jest.fn();
        await show(
          <AcmeTheme motion={motion}>
            <Screen onSelect={onSelect}>{overlay}</Screen>
          </AcmeTheme>,
          DEFAULT_LABELS,
        );
        await press("More");
        await frames();
        expect(isOnScreen("Delete")).toBe(true);
        await press("Delete");
        await frames();
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(isOnScreen("Sure?")).toBe(true);
        expect(isOnScreen("Delete")).toBe(false);
        expect(phone.refused).toEqual([]);
      });
    }
  }

  test("from a SplitButton", async () => {
    function Split() {
      const [chosen, setChosen] = useState("");
      return (
        <>
          <SplitButton label="Save" items={[{ id: "as", label: "Save as" }]} onSelect={setChosen} />
          <Dialog open={chosen === "as"} onClose={() => {}} title="Name" />
        </>
      );
    }
    await show(<Split />, DEFAULT_LABELS);
    await finger().press(screen.getByLabelText(DEFAULT_LABELS.moreActions));
    await frames();
    await press("Save as");
    await frames();
    expect(isOnScreen("Name")).toBe(true);
  });
});

describe("an item is chosen once, after the menu is gone", () => {
  const menu = (onSelect: () => void) => (
    <Menu
      label="Actions"
      trigger={trigger}
      items={[
        { label: "Delete", onSelect },
        { label: "Copy", onSelect },
      ]}
    />
  );

  test("whatever is pressed while it goes", async () => {
    const open: number[] = [];
    const onSelect = jest.fn(() => {
      open.push(windows().length);
    });
    await show(menu(onSelect), DEFAULT_LABELS);
    await press("More");
    await frames();
    await press("Delete");
    await press("Copy");
    await frames();
    expect(onSelect).toHaveBeenCalledTimes(1);
    // And again the next time.
    await press("More");
    await frames();
    await press("Copy");
    await frames();
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(open).toEqual([0, 0]);
  });

  test("where the choice takes the menu away", async () => {
    const onSelect = jest.fn();
    await show(
      <Screen onSelect={onSelect} keepsMenu={false}>
        {(open) => <Dialog open={open} onClose={() => {}} title="Sure?" />}
      </Screen>,
      DEFAULT_LABELS,
    );
    await press("More");
    await frames();
    await press("Delete");
    await frames();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(isOnScreen("Sure?")).toBe(true);
  });

  test("where the menu is taken away while it goes", async () => {
    const onSelect = jest.fn();
    await show(menu(onSelect), DEFAULT_LABELS);
    await press("More");
    await frames();
    await press("Delete");
    await screen.rerender(<Text>Elsewhere</Text>);
    await frames(3);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test("also where the menu is opened again while it goes", async () => {
    const onSelect = jest.fn();
    await show(menu(onSelect), DEFAULT_LABELS);
    await press("More");
    await frames();
    await press("Delete");
    // Up to the window's leaving and through it, a frame at a time.
    for (let i = 0; i < 90 && windows().length > 0; i++) {
      if (windows()[0]?.host.props.visible === false) break;
      await frame();
    }
    await press("More");
    await frames();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(isOnScreen("Copy")).toBe(true);
    await press("Copy");
    await frames();
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(windows()).toHaveLength(0);
  });

  test("and not at all where nothing was chosen", async () => {
    const onSelect = jest.fn();
    await show(menu(onSelect), DEFAULT_LABELS);
    await press("More");
    await frames();
    await act(async () => call(windows()[0]?.host as Host, "onRequestClose"));
    await frames();
    expect(windows()).toHaveLength(0);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("an item with items of its own", () => {
  const onSelect = jest.fn<(name: string) => void>();
  const choose = (name: string) => ({ label: name, onSelect: () => onSelect(name) });
  const menu = (
    <Menu
      label="Report"
      trigger={trigger}
      items={[
        choose("Rename"),
        {
          label: "Share",
          items: [
            choose("Copy the link"),
            { type: "separator" },
            { label: "Send to", items: [choose("The team"), choose("Everyone")] },
          ],
        },
        { label: "Export", disabled: true, items: [choose("PDF")] },
      ]}
    />
  );
  const focused = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent");
  const isTitled = (name: string) => screen.queryByRole("heading", { name }) !== null;
  const back = () => screen.queryByRole("button", { name: DEFAULT_LABELS.back });
  /** Android's Back, and Escape on a keyboard, as React Native tells the window of them. */
  const goBack = async () => {
    const window = windows().at(-1);
    await act(async () => {
      if (window) call(window.host, "onRequestClose");
    });
    await frames();
  };
  const open = async () => {
    onSelect.mockClear();
    await show(menu, DEFAULT_LABELS);
    focused.mockClear();
    await press("More");
    await frames();
  };

  // behavior: Menu.opensSubmenus
  test("shows them in the same sheet under its label", async () => {
    await open();
    expect(isTitled("Report")).toBe(true);
    expect(back()).toBeNull();
    const row = screen.getByRole("menuitem", { name: "Share" });
    expect(row.props.accessibilityState).toMatchObject({ expanded: false });
    expect(
      screen.getByRole("menuitem", { name: "Rename" }).props.accessibilityState,
    ).not.toHaveProperty("expanded", false);
    // A disabled one opens nothing.
    await press("Export");
    expect(isTitled("Report")).toBe(true);
    await press("Share");
    await frames();
    expect(windows()).toHaveLength(1);
    expect(isTitled("Share")).toBe(true);
    expect(isOnScreen("Copy the link")).toBe(true);
    expect(isOnScreen("Rename")).toBe(false);
    expect(focused.mock.calls.map(([, event]) => event)).toEqual(["focus"]);
    await press("Send to");
    await frames();
    expect(isTitled("Send to")).toBe(true);
    expect(isOnScreen("Everyone")).toBe(true);
    expect(focused).toHaveBeenCalledTimes(2);
    expect(onSelect).not.toHaveBeenCalled();
  });

  // behavior: Menu.leavesSubmenus
  test("goes back one level by its row and by Back, which closes the sheet from the first", async () => {
    await open();
    for (const way of [goBack, () => press(DEFAULT_LABELS.back)]) {
      await press("Share");
      await frames();
      await press("Send to");
      await frames();
      expect(isTitled("Send to")).toBe(true);
      focused.mockClear();
      await way();
      expect(isTitled("Share")).toBe(true);
      expect(isOnScreen("Copy the link")).toBe(true);
      await way();
      expect(isTitled("Report")).toBe(true);
      expect(back()).toBeNull();
      // To the row it came from, each time.
      expect(focused).toHaveBeenCalledTimes(2);
    }
    await goBack();
    expect(windows()).toHaveLength(0);
    expect(onSelect).not.toHaveBeenCalled();
    // It opens on its first level again.
    await press("More");
    await frames();
    await press("Share");
    await frames();
    await finger().press(screen.getByRole("button", { name: DEFAULT_LABELS.close }));
    await frames();
    expect(windows()).toHaveLength(0);
    await press("More");
    await frames();
    expect(isTitled("Report")).toBe(true);
  });

  // behavior: Menu.choosesInSubmenu
  test("runs the one that is chosen in them, once the sheet is gone", async () => {
    await open();
    await press("Share");
    await frames();
    await press("Send to");
    await frames();
    await press("Everyone");
    expect(onSelect).not.toHaveBeenCalled();
    // Its rows stay while the sheet leaves.
    expect(isTitled("Send to")).toBe(true);
    await frames();
    expect(onSelect.mock.calls).toEqual([["Everyone"]]);
    expect(windows()).toHaveLength(0);
  });
});
