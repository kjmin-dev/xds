import { DescriptionList } from "@acme/ui";
import type { View } from "./helpers.tsx";

export const view: View<"DescriptionList"> = ({ props }) => (
  <DescriptionList
    items={(props.items ?? []).map((item) => ({
      term: item.term ?? "",
      description: item.description ?? "",
    }))}
    layout={props.layout}
    columns={props.columns}
  />
);
