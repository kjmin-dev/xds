import { DescriptionList } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"DescriptionList"> = ({ props }) => (
  <DescriptionList
    items={items(props.items).map((item) => ({
      term: item.term ?? "",
      description: item.description ?? "",
    }))}
    layout={props.layout}
    columns={props.columns}
  />
);
