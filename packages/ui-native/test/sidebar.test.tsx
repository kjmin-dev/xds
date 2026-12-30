// What a Sidebar says to a screen reader, what of it scrolls, and how it fits an AppShell.

import { defaultTheme } from "@acme/tokens";
import { bookmark, house, users } from "@acme/tokens/icons";
import { expect, jest, test } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { AppShell, Sidebar, type SidebarProps, Text } from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import type { Host } from "./phone.tsx";
import { show } from "./said.tsx";

const SECTIONS = [
  { items: [{ value: "home", label: "Home", icon: house, count: 0 }] },
  {
    title: "Library",
    items: [
      { value: "saved", label: "Saved", icon: bookmark, count: 128 },
      { value: "people", label: "People", icon: users, count: 3 },
    ],
  },
];

const { sidebar, sidebarRail, targetMin } = defaultTheme.size.touch;

function Places(props: Partial<SidebarProps>) {
  return <Sidebar label="Main" sections={SECTIONS} value="home" onChange={() => {}} {...props} />;
}

const styleOf = (element: { props: Record<string, unknown> }) =>
  StyleSheet.flatten(element.props.style as object) as Record<string, unknown>;

const names = () =>
  screen.getAllByRole("button").map((place) => String(place.props.accessibilityLabel));

/** The texts drawn inside the view that scrolls, and those outside it. */
function texts() {
  const found = { scrolls: [] as string[], stays: [] as string[] };
  const visit = (node: Host | string, scrolls: boolean) => {
    if (typeof node === "string") found[scrolls ? "scrolls" : "stays"].push(node);
    else
      for (const child of node.children ?? [])
        visit(child, scrolls || node.type === "RCTScrollView");
  };
  visit(screen.toJSON() as unknown as Host, false);
  return found;
}

// behavior: Sidebar.saysCurrent
test("the current place says it is selected, and no other does", async () => {
  const onChange = jest.fn();
  await show(<Places value="saved" onChange={onChange} />);
  const selected = () => screen.getByRole("button", { selected: true }).props.accessibilityLabel;
  expect(selected()).toBe("Saved, 99+");
  expect(names()).toEqual(["Home", "Saved, 99+", "People, 3"]);
  expect(screen.getByRole("heading", { name: "Library" })).toBeTruthy();
  // A press asks for a place, and the app decides.
  await fireEvent.press(screen.getByRole("button", { name: "People, 3" }));
  expect(onChange.mock.calls).toEqual([["people"]]);
  expect(selected()).toBe("Saved, 99+");
});

// behavior: Sidebar.keepsNamesCollapsed
test("a collapsed sidebar shows no words and keeps the name of each place", async () => {
  await show(<Places collapsed value="saved" />);
  expect(names()).toEqual(["Home", "Saved", "People"]);
  expect(screen.getByRole("button", { selected: true }).props.accessibilityLabel).toBe("Saved");
  expect(texts()).toEqual({ scrolls: [], stays: [] });
});

// behavior: Sidebar.keepsEdgesInView
test("the places scroll, and the header and the footer do not", async () => {
  await show(<Places header={<Text>Acme</Text>} footer={<Text>Ada</Text>} />);
  expect(texts()).toEqual({
    scrolls: ["Home", "Library", "Saved", "99+", "People", "3"],
    stays: ["Acme", "Ada"],
  });
});

// behavior: Sidebar.fitsShell
test("the slot of a shell is as wide as the sidebar in it, and draws the one edge", async () => {
  const shell = async (collapsed: boolean) => {
    await show(
      <AppShell sizeClass="expanded" sidebar={<Places collapsed={collapsed} />}>
        <Text>Page</Text>
      </AppShell>,
      {},
    );
    const slot = styleOf(screen.getByLabelText(DEFAULT_LABELS.navigation));
    const own = styleOf(screen.getByLabelText("Main"));
    await screen.unmount();
    expect(slot).toMatchObject({ padding: 0, borderEndWidth: defaultTheme.border.width.thin });
    expect(own).not.toHaveProperty("borderEndWidth");
    expect(own).not.toHaveProperty("width");
    return slot.width;
  };
  expect(await shell(false)).toBe(sidebar);
  expect(await shell(true)).toBe(sidebarRail);
});

test("in the drawer of a compact shell it fills the drawer and takes its surface", async () => {
  await show(
    <AppShell sizeClass="compact" sidebar={<Places />} drawerOpen>
      <Text>Page</Text>
    </AppShell>,
    {},
  );
  const own = styleOf(screen.getByLabelText("Main"));
  expect(own).toMatchObject({ flexGrow: 1, flexShrink: 1 });
  for (const key of ["width", "backgroundColor", "borderEndWidth", "padding"]) {
    expect(own).not.toHaveProperty(key);
  }
});

test("a slot that an app fills by hand keeps the width and the padding of a sidebar", async () => {
  await show(
    <AppShell sizeClass="expanded" sidebar={<Text>Places</Text>}>
      <Text>Page</Text>
    </AppShell>,
    {},
  );
  const slot = styleOf(screen.getByLabelText(DEFAULT_LABELS.navigation));
  expect(slot).toMatchObject({ width: sidebar, padding: defaultTheme.space[3] });
});

test("every place is as high as the smallest target, collapsed or not", async () => {
  for (const collapsed of [false, true]) {
    await show(<Places collapsed={collapsed} />);
    for (const place of screen.getAllByRole("button")) {
      expect(styleOf(place).minHeight).toBeGreaterThanOrEqual(targetMin);
    }
    await screen.unmount();
  }
});
