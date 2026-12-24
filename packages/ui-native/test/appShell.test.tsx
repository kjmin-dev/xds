import { expect, jest, test } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { I18nManager, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppShell, Text } from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";

/** A phone on its side, with its camera on the right. */
const metrics = {
  frame: { x: 0, y: 0, width: 844, height: 390 },
  insets: { top: 0, right: 47, bottom: 21, left: 0 },
};

test("the drawer keeps clear of the camera on the side it opens at", async () => {
  const room = async (rtl: boolean) => {
    const direction = jest.replaceProperty(I18nManager, "isRTL", rtl);
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <AppShell drawer={<Text>Menu</Text>} drawerOpen>
          <Text>Page</Text>
        </AppShell>
      </SafeAreaProvider>,
    );
    const { style } = screen.getByLabelText(DEFAULT_LABELS.navigation).props;
    await screen.unmount();
    direction.restore();
    return StyleSheet.flatten(style).paddingStart as number;
  };
  expect((await room(true)) - (await room(false))).toBe(47);
});
