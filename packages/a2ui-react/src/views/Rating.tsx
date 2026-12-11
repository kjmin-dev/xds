import { Rating } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Rating"> = ({ props }) => (
  <Rating
    label={props.label ?? ""}
    value={props.value ?? 0}
    size={props.size}
    allowHalf={props.allowHalf}
    disabled={props.disabled}
    readOnly={props.readOnly}
    max={props.max}
    onChange={props.setValue}
  />
);
