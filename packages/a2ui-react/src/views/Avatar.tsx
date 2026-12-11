import { sanitizeMediaUrl } from "@a2ui/web_core";
import { Avatar } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Avatar"> = ({ props }) => (
  <Avatar name={props.name ?? ""} src={sanitizeMediaUrl(props.src)} size={props.size} />
);
