import {
  classes,
  rootAttributes,
  rootPart,
  SCROLL_AREA_PARTS,
  type ScrollAreaBaseProps,
} from "@acme/ui-core";
import type { CSSProperties, ReactNode } from "react";
import type { RootProps } from "./root.ts";

export type { ScrollOrientation } from "@acme/ui-core";

export type ScrollAreaProps = ScrollAreaBaseProps &
  RootProps & {
    children: ReactNode;
  };

/** Scrollable container with token-styled scrollbars and optional overflow edge fade masks. */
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

  const mergedStyle: CSSProperties | undefined =
    maxHeight !== undefined ? { ...style, maxHeight: `${maxHeight}px` } : style;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={label}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Scrollable region must be keyboard focusable per WAI-ARIA.
      tabIndex={0}
      className={classes(rootPart("ScrollArea"), className)}
      style={mergedStyle}
      data-orientation={orientation}
      data-fade-edges={fadeEdges ? "true" : undefined}
    >
      <div className={SCROLL_AREA_PARTS.viewport}>{children}</div>
    </div>
  );
}
