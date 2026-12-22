import type { Component } from "../components.ts";

export const PullToRefreshPage: Component = {
  name: "PullToRefresh",
  slug: "pull-to-refresh",
  summary:
    "Touch-native pull-to-refresh container wrapping scrollable content with a themed refresh indicator.",
  guidance: [
    "Use PullToRefresh on mobile feeds and lists where users expect to pull down to fetch fresh data.",
    "Pass `refreshing={true}` while the reload is in flight and clear it once new data arrives.",
  ],
  example: `import { PullToRefresh, Text } from "@acme/ui-native";

<PullToRefresh refreshing={refreshing} onRefresh={reload}>
  <Text>Latest activity</Text>
</PullToRefresh>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "refreshing",
      type: "boolean",
      description: "Required. Whether a refresh is currently in progress.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label. Defaults to `Labels.refresh`.",
    },
    {
      name: "onRefresh",
      type: "() => void",
      description: "Required. Called when the user triggers a refresh.",
    },
    { name: "children", type: "ReactNode", description: "Required. Scrollable content." },
  ],
  demo: "native",
};
