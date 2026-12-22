import {
  classes,
  followScrollEdges,
  rootAttributes,
  rootPart,
  SCROLL_AREA_PARTS,
  type ScrollAreaBaseProps,
} from "@acme/ui-core";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import type { RootProps } from "./root.ts";

export type { ScrollOrientation } from "@acme/ui-core";

export type ScrollAreaProps = ScrollAreaBaseProps &
  RootProps & {
    children: ReactNode;
  };

/**
 * A box that scrolls what it holds, with the design system's scrollbars. With `fadeEdges` the
 * content fades at each edge that has more beyond it. It takes the focus, so that the keyboard
 * scrolls it.
 */
export function ScrollArea(props: ScrollAreaProps) {
  const {
    label,
    orientation = "vertical",
    fadeEdges = false,
    maxHeight,
    children,
    className,
    style,
  } = props;
  const viewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(
    () => (fadeEdges && viewport.current ? followScrollEdges(viewport.current) : undefined),
    [fadeEdges],
  );

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("ScrollArea"), className)}
      style={maxHeight === undefined ? style : { maxHeight: `${maxHeight}px`, ...style }}
      data-orientation={orientation}
      data-fade-edges={fadeEdges ? "true" : undefined}
    >
      <div
        ref={viewport}
        role="region"
        aria-label={label}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a region that scrolls has to take the focus for the keyboard to scroll it
        tabIndex={0}
        className={SCROLL_AREA_PARTS.viewport}
      >
        <div className={SCROLL_AREA_PARTS.content}>{children}</div>
      </div>
    </div>
  );
}
