// What every section of the preview is drawn in: a card under the section's name.

import { Card, SectionHeader } from "@acme/ui-nsh";
import { View } from "nsh";
import type { JSX } from "nsh/types";
import { space } from "../theme.ts";

export function SectionCard(props: { title: string; description: string; children?: JSX.Element }) {
  return (
    <Card style={{ width: "100%" }}>
      <View style={{ gap: space[3] }}>
        <SectionHeader title={props.title} description={props.description} />
        {props.children}
      </View>
    </Card>
  );
}

/** A row of specimens that wraps where the window or the screen ends. */
export function Row(props: { gap?: number; children?: JSX.Element }) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: props.gap ?? space[2],
      }}
    >
      {props.children}
    </View>
  );
}
