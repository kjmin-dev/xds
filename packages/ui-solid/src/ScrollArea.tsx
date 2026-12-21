import { classes, rootPart, SCROLL_AREA_PARTS, type ScrollAreaBaseProps } from "@acme/ui-core";
import type { Element } from "solid-js";
import { layStyle, type RootProps, rootAttributes } from "./root.ts";

export type { ScrollOrientation } from "@acme/ui-core";

export type ScrollAreaProps = ScrollAreaBaseProps &
  RootProps & {
    children: Element;
  };

const ROOT = rootPart("ScrollArea");

export function ScrollArea(props: ScrollAreaProps) {
  const orientation = () => props.orientation ?? "vertical";
  const mergedStyle = () =>
    props.maxHeight !== undefined
      ? layStyle({ "max-height": `${props.maxHeight}px` }, props.style)
      : props.style;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={props.label}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Scrollable region must be keyboard focusable per WAI-ARIA.
      tabindex={0}
      class={classes(ROOT, props.class)}
      style={mergedStyle()}
      data-orientation={orientation()}
      data-fade-edges={props.fadeEdges ? "true" : undefined}
    >
      <div class={SCROLL_AREA_PARTS.viewport}>{props.children}</div>
    </div>
  );
}
