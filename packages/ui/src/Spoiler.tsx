import {
  classes,
  rootAttributes,
  rootPart,
  SPOILER_PARTS,
  type SpoilerBaseProps,
} from "@acme/ui-core";
import { type CSSProperties, type ReactNode, useId, useState } from "react";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type SpoilerProps = SpoilerBaseProps &
  RootProps & {
    children: ReactNode;
    onExpandedChange?: (expanded: boolean) => void;
  };

/** Clamps long text or content to a line limit with a Show more / Show less toggle button. */
export function Spoiler(props: SpoilerProps) {
  const labels = useLabels();
  const {
    label,
    maxLines = 3,
    expanded,
    defaultExpanded = false,
    expandLabel,
    collapseLabel,
    children,
    onExpandedChange,
    className,
    style,
  } = props;

  const contentId = useId();
  const [internal, setInternal] = useState(defaultExpanded);
  const isExpanded = expanded !== undefined ? expanded : internal;
  const resolvedExpand = expandLabel ?? labels.showMore;
  const resolvedCollapse = collapseLabel ?? labels.showLess;

  const toggle = () => {
    const next = !isExpanded;
    if (expanded === undefined) setInternal(next);
    onExpandedChange?.(next);
  };

  const contentStyle = { "--acme-spoiler-max-lines": String(maxLines) } as CSSProperties;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={label}
      className={classes(rootPart("Spoiler"), className)}
      style={style}
      data-expanded={isExpanded ? "true" : "false"}
    >
      <div id={contentId} className={SPOILER_PARTS.content} style={contentStyle}>
        {children}
      </div>
      <button
        type="button"
        className={SPOILER_PARTS.toggle}
        aria-expanded={isExpanded}
        aria-controls={contentId}
        onClick={toggle}
      >
        {isExpanded ? resolvedCollapse : resolvedExpand}
      </button>
    </div>
  );
}
