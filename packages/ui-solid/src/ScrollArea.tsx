import {
  classes,
  followScrollEdges,
  rootPart,
  SCROLL_AREA_PARTS,
  type ScrollAreaBaseProps,
} from "@acme/ui-core";
import { createEffect, createSignal, type Element } from "solid-js";
import { layStyle, type RootProps, rootAttributes } from "./root.ts";

export type { ScrollOrientation } from "@acme/ui-core";

export type ScrollAreaProps = ScrollAreaBaseProps &
  RootProps & {
    children: Element;
  };

const ROOT = rootPart("ScrollArea");

/**
 * A box that scrolls what it holds, with the design system's scrollbars. With `fadeEdges` the
 * content fades at each edge that has more beyond it. It takes the focus, so that the keyboard
 * scrolls it.
 */
export function ScrollArea(props: ScrollAreaProps) {
  const [viewport, setViewport] = createSignal<HTMLDivElement>();
  createEffect(
    () => [viewport(), Boolean(props.fadeEdges)] as const,
    ([element, fades]) => (element && fades ? followScrollEdges(element) : undefined),
  );

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={
        props.maxHeight === undefined
          ? props.style
          : layStyle({ "max-height": `${props.maxHeight}px` }, props.style)
      }
      data-orientation={props.orientation ?? "vertical"}
      data-fade-edges={props.fadeEdges ? "true" : undefined}
    >
      <div
        ref={setViewport}
        role="region"
        aria-label={props.label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a region that scrolls has to take the focus for the keyboard to scroll it
        tabindex={0}
        class={SCROLL_AREA_PARTS.viewport}
      >
        <div class={SCROLL_AREA_PARTS.content}>{props.children}</div>
      </div>
    </div>
  );
}
