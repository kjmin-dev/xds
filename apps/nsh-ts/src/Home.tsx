// The starter screen of the app, on a desktop and on a phone.

import { Badge, Button, Card, Text } from "@acme/ui-nsh";
import { View } from "nsh";
import { colors, mode, setMode, space } from "./theme.ts";

/** The widest the card grows, in points: a window's column of text. */
const CARD_WIDTH = 520;

export function Home(props: { onOpenDesign: () => void }) {
  return (
    <View
      style={{
        flex: 1,
        width: "100%",
        alignItems: "center",
        justifyContent: "center",
        padding: space[6],
        backgroundColor: colors().backgroundBase,
      }}
    >
      <Card style={{ width: "100%", maxWidth: CARD_WIDTH }}>
        <View style={{ gap: space[4] }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
            <Badge tone="accent">TSX</Badge>
            <Badge tone="success">Native views</Badge>
          </View>
          <Text variant="title">Acme (Native Shell)</Text>
          <Text tone="secondary">
            One TSX app for the desktop, iOS and Android: native views that acme-ui-nsh draws from
            the design tokens, the same ones a Rust app shows.
          </Text>
          <View
            style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space[2] }}
          >
            <Button onPress={() => props.onOpenDesign()}>Open Design Preview</Button>
            <Button
              variant="secondary"
              onPress={() => setMode(mode() === "dark" ? "light" : "dark")}
            >
              Toggle Light / Dark
            </Button>
            <Button variant="ghost" onPress={() => setMode("system")}>
              Follow System
            </Button>
          </View>
        </View>
      </Card>
    </View>
  );
}
