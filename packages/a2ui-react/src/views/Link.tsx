import { Link } from "@acme/ui";
import { send, linkHref, type View } from "./helpers.tsx";

export const view: View<"Link"> = ({ props }) => (
  <Link
    href={linkHref(props.href)}
    external={props.external}
    disabled={props.disabled}
    onPress={send(props.onPress)}
  >
    {props.label}
  </Link>
);
