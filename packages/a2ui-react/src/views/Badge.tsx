import { Badge } from "@acme/ui";
import { glyph, type View } from "./helpers.tsx";

export const view: View<"Badge"> = ({ props, resolve }) => (
  <Badge tone={resolve.badgeTone(props.tone)} dot={props.dot} icon={glyph(props.icon)}>
    {props.label}
  </Badge>
);
