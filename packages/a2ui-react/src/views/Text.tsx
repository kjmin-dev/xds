import { Text } from "@acme/ui";
import { type View } from "./helpers.tsx";

export const view: View<"Text"> = ({ props, resolve }) => (
  <Text variant={resolve.textVariant(props.variant)} tone={props.tone}>
    {props.text}
  </Text>
);
