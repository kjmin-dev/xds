import { Sources } from "@acme/ui";
import { items, linkHref, type View } from "./helpers.tsx";

export const view: View<"Sources"> = ({ props }) => (
  <Sources
    label={props.label ?? ""}
    variant={props.variant}
    items={items(props.items).map((item, i) => ({
      id: item.id ?? String(i),
      title: item.title ?? "",
      url: linkHref(item.url),
      domain: item.domain,
      snippet: item.snippet,
    }))}
    onSelect={props.onSelect ? () => void props.onSelect?.() : undefined}
  />
);
