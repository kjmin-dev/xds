import { Banner } from "@acme/ui";
import { send, type View } from "./helpers.tsx";

export const view: View<"Banner"> = ({ props, resolve }) => (
  <Banner
    tone={resolve.bannerTone(props.tone)}
    title={props.title}
    action={
      props.action && {
        label: props.action.label ?? "",
        onPress: () => void props.action?.onPress?.(),
      }
    }
    onDismiss={send(props.onDismiss)}
    dismissLabel={props.dismissLabel}
  >
    {props.message}
  </Banner>
);
