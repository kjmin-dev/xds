import { sanitizeMediaUrl } from "@a2ui/web_core";
import { MediaCard } from "@acme/ui";
import { child, givenTexts, send, type View } from "./helpers.tsx";

export const view: View<"MediaCard"> = ({ props, buildChild }) => (
  <MediaCard
    layout={props.layout}
    src={sanitizeMediaUrl(props.src)}
    alt={props.alt}
    ratio={props.ratio}
    badge={props.badge}
    progress={props.progress}
    title={props.title ?? ""}
    meta={givenTexts(props.meta)}
    leading={child(buildChild, props.leading)}
    action={child(buildChild, props.action)}
    onPress={send(props.onPress)}
  />
);
