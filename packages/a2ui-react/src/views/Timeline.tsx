import { Timeline } from "@acme/ui";
import type { View } from "./helpers.tsx";

export const view: View<"Timeline"> = ({ props }) => (
  <Timeline
    items={(props.items ?? []).map((item, index) => ({
      id: item.id ?? String(index),
      title: item.title ?? "",
      description: item.description,
      timestamp: item.timestamp,
      tone: item.tone,
    }))}
  />
);
