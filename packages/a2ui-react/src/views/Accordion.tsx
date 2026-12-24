import { Accordion } from "@acme/ui";
import { child, items, texts, type View } from "./helpers.tsx";

export const view: View<"Accordion"> = ({ props, buildChild }) => (
  <Accordion
    items={items(props.items).map((item) => ({
      value: item.value ?? "",
      title: item.title ?? "",
      description: item.description,
      content: child(buildChild, item.content),
    }))}
    expanded={texts(props.expanded)}
    onChange={props.setExpanded}
    multiple={props.multiple}
  />
);
