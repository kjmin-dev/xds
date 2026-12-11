import { Card } from "@acme/ui";
import { child, children, send, type View } from "./helpers.tsx";

export const view: View<"Card"> = ({ props, buildChild, resolve }) => (
  <Card
    title={props.title}
    description={props.description}
    actions={children(buildChild, props.actions)}
    media={child(buildChild, props.media)}
    onPress={send(props.onPress)}
    flush={props.flush}
    selected={props.selected}
    variant={resolve.cardVariant(props.variant)}
  >
    {children(buildChild, props.children)}
  </Card>
);
