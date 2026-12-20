// The Native Shell (NSH) app in TSX: one front end for the desktop, iOS and Android, drawn with
// the components of `@acme/ui-nsh`, the Rust library a Rust app takes as a crate.

import { TopBar } from "@acme/ui-nsh";
import { mount, signal, View } from "nsh";
import { Window } from "nsh/desktop";
import { DesignPreview } from "./src/design/DesignPreview.tsx";
import { Home } from "./src/Home.tsx";
import { applyLaunchOptions, colors, direction, input } from "./src/theme.ts";

function App() {
  const showDesign = signal(false);
  void applyLaunchOptions().then((launch) => {
    if (launch.design) showDesign.set(true);
  });
  const page = () =>
    showDesign() ? <DesignPreview /> : <Home onOpenDesign={() => showDesign.set(true)} />;
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        direction: direction(),
        backgroundColor: colors().backgroundBase,
      }}
    >
      {input() === "touch" ? (
        // A screen: a top bar names the place and goes back, clear of the status bar. A window
        // has its own way back, and the page fills it.
        <View
          style={{
            width: "100%",
            paddingTop: "env(safe-area-inset-top)",
            backgroundColor: colors().topBarBackground,
          }}
        >
          {showDesign() ? (
            <TopBar title="Design" onBack={() => showDesign.set(false)} />
          ) : (
            <TopBar title="Acme" />
          )}
        </View>
      ) : null}
      <View style={{ flex: 1, width: "100%" }}>{page()}</View>
    </View>
  );
}

mount(() => (
  <Window id="main" title="Acme" defaultSize={{ width: 1100, height: 760 }}>
    {App}
  </Window>
));
