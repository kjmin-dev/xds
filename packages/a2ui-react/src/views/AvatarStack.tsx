import { sanitizeMediaUrl } from "@a2ui/web_core";
import { AvatarStack } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"AvatarStack"> = ({ props }) => (
  <AvatarStack
    people={(props.people ?? []).map((person) => ({
      name: person.name ?? "",
      src: sanitizeMediaUrl(person.src),
    }))}
    max={props.max}
    label={props.label}
    size={props.size}
  />
);
