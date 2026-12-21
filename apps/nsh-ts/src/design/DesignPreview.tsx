// The design preview: every token and every component, in the form the input in effect gives
// them. A pointer's on a desktop, a finger's on a phone, and either on any machine with the
// toolbar's switch.
//
// Each section has a file of its own, which holds what it shows and the state it keeps; this
// one keeps their order and what they share.

import { Button, Text } from "@acme/ui-nsh";
import { Scroll, View } from "nsh";
import {
  colors,
  contrast,
  density,
  direction,
  input,
  mode,
  radius,
  resetTheme,
  setContrast,
  setDensity,
  setDirection,
  setInput,
  setMode,
  space,
} from "../theme.ts";
import { Actions } from "./sections/Actions.tsx";
import { Controls } from "./sections/Controls.tsx";
import { Display } from "./sections/Display.tsx";
import { Foundations } from "./sections/Foundations.tsx";
import { Inputs } from "./sections/Inputs.tsx";
import { Navigation } from "./sections/Navigation.tsx";
import { Overlays } from "./sections/Overlays.tsx";
import { Pickers } from "./sections/Pickers.tsx";
import { Tier1 } from "./sections/Tier1.tsx";
import { Tier2 } from "./sections/Tier2.tsx";
import { Tier3 } from "./sections/Tier3.tsx";
import { Tier4 } from "./sections/Tier4.tsx";
import { Touch } from "./sections/Touch.tsx";

function Toolbar() {
  const touch = () => input() === "touch";
  return (
    <View
      style={{
        // A window has the room for the title beside the switches; a phone stacks them.
        flexDirection: touch() ? "column" : "row",
        flexWrap: touch() ? "nowrap" : "wrap",
        alignItems: touch() ? "stretch" : "center",
        justifyContent: "space-between",
        gap: space[2],
        padding: space[3],
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors().borderDefault,
        backgroundColor: colors().backgroundSurface,
      }}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[2] }}>
        <Text variant="heading">Acme Design Preview (NSH, TSX)</Text>
        <Text variant="detail" tone="secondary">
          {/* What the contract has for the input: all but the other input's own. */}
          {touch() ? "Touch · 66 components" : "Pointer · 70 components"}
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          // No wider than the bar, so the switches wrap in a window as narrow as a phone.
          flexShrink: 1,
          minWidth: 0,
          alignItems: "center",
          gap: space[2],
        }}
      >
        <Button variant="ghost" size="sm" onPress={() => setMode("system")}>
          System
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onPress={() => setMode(mode() === "dark" ? "light" : "dark")}
        >
          Light / Dark
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onPress={() => setContrast(contrast() === "more" ? "standard" : "more")}
        >
          Contrast
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onPress={() => setDensity(density() === "compact" ? "comfortable" : "compact")}
        >
          Density
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onPress={() => setDirection(direction() === "rtl" ? "ltr" : "rtl")}
        >
          LTR / RTL
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onPress={() => setInput(input() === "touch" ? "pointer" : "touch")}
        >
          Pointer / Touch
        </Button>
        <Button variant="ghost" size="sm" onPress={resetTheme}>
          Reset Theme
        </Button>
      </View>
    </View>
  );
}

export function DesignPreview() {
  return (
    <Scroll style={{ flex: 1, width: "100%", backgroundColor: colors().backgroundBase }}>
      <View
        style={{
          width: "100%",
          gap: space[4],
          paddingHorizontal: space[4],
          // The top is the screen's to clear, under the bar the app puts over the preview; the
          // end of the page stays clear of a phone's home indicator.
          paddingTop: space[4],
          paddingBottom: `calc(env(safe-area-inset-bottom) + ${space[4]}px)`,
        }}
      >
        <Toolbar />
        <Foundations />
        <Actions />
        <Controls />
        <Inputs />
        <Pickers />
        <Overlays />
        <Display />
        <Navigation />
        <Tier1 />
        <Tier2 />
        <Tier3 />
        <Tier4 />
        {input() === "touch" ? <Touch /> : null}
      </View>
    </Scroll>
  );
}
