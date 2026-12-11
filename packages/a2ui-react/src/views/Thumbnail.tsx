import { sanitizeMediaUrl } from "@a2ui/web_core";
import { Thumbnail } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Thumbnail"> = ({ props }) => (
  <Thumbnail
    src={sanitizeMediaUrl(props.src)}
    alt={props.alt ?? ""}
    ratio={props.ratio}
    badge={props.badge}
    progress={props.progress}
  />
);
