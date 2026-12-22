import { ASPECT_RATIO_PARTS, type AspectRatioBaseProps, classes, rootPart } from "@acme/ui-core";
import type { Element } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { AspectRatioValue } from "@acme/ui-core";

export type AspectRatioProps = AspectRatioBaseProps &
  RootProps & {
    children: Element;
  };

const ROOT = rootPart("AspectRatio");

export function AspectRatio(props: AspectRatioProps) {
  const defaults = useDefaults("AspectRatio");
  const ratio = () => props.ratio ?? defaults().ratio ?? "16:9";

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-ratio={ratio()}
    >
      <div class={ASPECT_RATIO_PARTS.content}>{props.children}</div>
    </div>
  );
}
