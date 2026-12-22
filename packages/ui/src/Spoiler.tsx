import {
  classes,
  isControlled,
  rootAttributes,
  rootPart,
  SPOILER_PARTS,
  type SpoilerBaseProps,
  watchSpoiler,
} from "@acme/ui-core";
import {
  type CSSProperties,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useControllable } from "./controllable.ts";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type SpoilerProps = SpoilerBaseProps &
  RootProps & {
    children: ReactNode;
    onExpandedChange?: (expanded: boolean) => void;
  };

/**
 * Cuts long content off after a number of lines, with a toggle that shows the rest. Content that
 * fits has no toggle. Without `expanded` it keeps its own state, from `defaultExpanded`.
 */
export function Spoiler(props: SpoilerProps) {
  const labels = useLabels();
  const { label, maxLines = 3, expandLabel, collapseLabel, children, className, style } = props;
  const contentId = useId();
  const content = useRef<HTMLDivElement>(null);
  const [clamped, setClamped] = useState(false);
  const [expanded, setExpanded] = useControllable(
    isControlled(props, "expanded"),
    props.expanded ?? false,
    props.defaultExpanded ?? false,
    (next) => props.onExpandedChange?.(next),
  );
  useLayoutEffect(
    () => (content.current ? watchSpoiler(content.current, setClamped) : undefined),
    [],
  );

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={label}
      className={classes(rootPart("Spoiler"), className)}
      style={style}
      data-expanded={expanded}
    >
      <div
        ref={content}
        id={contentId}
        className={SPOILER_PARTS.content}
        style={{ "--acme-spoiler-max-lines": String(maxLines) } as CSSProperties}
      >
        {children}
      </div>
      {clamped && (
        <button
          type="button"
          className={SPOILER_PARTS.toggle}
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (collapseLabel ?? labels.showLess) : (expandLabel ?? labels.showMore)}
        </button>
      )}
    </div>
  );
}
