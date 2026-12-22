import type { Component } from "../components.ts";

export const SwipeableRowPage: Component = {
  name: "SwipeableRow",
  slug: "swipeable-row",
  summary:
    "Touch-native list row container revealing leading and trailing contextual swipe actions.",
  guidance: [
    "Use SwipeableRow on touch lists for quick contextual actions like Pin, Archive, or Delete.",
    'Use `tone="danger"` for destructive swipe actions and keep at most two actions per side.',
  ],
  example: `import { ListRow, SwipeableRow } from "@acme/ui-native";

<SwipeableRow
  label="Design review"
  leadingActions={[{ id: "pin", label: "Pin", tone: "accent" }]}
  trailingActions={[{ id: "delete", label: "Delete", tone: "danger" }]}
  onAction={handleAction}
>
  <ListRow title="Design review" description="Swipe left or right" />
</SwipeableRow>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. Accessible name for the swipeable row.",
    },
    {
      name: "leadingActions",
      type: "SwipeAction[]",
      description: "Actions revealed when swiping from the leading edge.",
    },
    {
      name: "trailingActions",
      type: "SwipeAction[]",
      description: "Actions revealed when swiping from the trailing edge.",
    },
    {
      name: "onAction",
      type: "(id: string) => void",
      description: "Called when a revealed action is triggered.",
    },
    { name: "children", type: "ReactNode", description: "Required. Row content." },
  ],
  demo: "native",
};
