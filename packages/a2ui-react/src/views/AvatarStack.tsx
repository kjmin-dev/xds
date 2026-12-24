import { sanitizeMediaUrl } from "@a2ui/web_core";
import { AvatarStack } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"AvatarStack"> = ({ props }) => (
  <AvatarStack
    people={items(props.people).map((person) => ({
      name: String(person.name ?? ""),
      src: sanitizeMediaUrl(person.src),
    }))}
    max={props.max}
    label={props.label}
    size={props.size}
  />
);
