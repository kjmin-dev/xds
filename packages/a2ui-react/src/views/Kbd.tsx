import { Kbd } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Kbd"> = ({ props }) => <Kbd label={props.label ?? ""} />;
