import { ListRow } from "@acme/ui";
import { child, send, type View } from "./helpers.tsx";

export const view: View<"ListRow"> = ({ props, buildChild }) => (
  <ListRow
    title={props.title ?? ""}
    description={props.description}
    leading={child(buildChild, props.leading)}
    trailing={child(buildChild, props.trailing)}
    onPress={send(props.onPress)}
    chevron={props.chevron}
    disabled={props.disabled}
    selected={props.selected}
    compact={props.compact}
  />
);
