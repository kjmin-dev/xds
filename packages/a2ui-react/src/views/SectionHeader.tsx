import { SectionHeader } from "@acme/ui";
import { glyph, type View } from "./helpers.tsx";

export const view: View<"SectionHeader"> = ({ props }) => (
  <SectionHeader
    title={props.title ?? ""}
    description={props.description}
    icon={glyph(props.icon)}
    level={props.level}
    action={
      props.action && {
        label: props.action.label ?? "",
        onPress: () => void props.action?.onPress?.(),
      }
    }
  />
);
