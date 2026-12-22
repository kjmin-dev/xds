import { classes, rootPart, SPOILER_PARTS, type SpoilerBaseProps } from "@acme/ui-core";
import { createSignal, createUniqueId, type Element } from "solid-js";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type SpoilerProps = SpoilerBaseProps &
  RootProps & {
    children: Element;
    onExpandedChange?: (expanded: boolean) => void;
  };

const ROOT = rootPart("Spoiler");

export function Spoiler(props: SpoilerProps) {
  const labels = useLabels();
  const contentId = createUniqueId();
  const [internal, setInternal] = createSignal(Boolean(props.defaultExpanded));
  const isExpanded = () => (props.expanded !== undefined ? props.expanded : internal());

  const toggle = () => {
    const next = !isExpanded();
    if (props.expanded === undefined) setInternal(next);
    props.onExpandedChange?.(next);
  };

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-expanded={isExpanded() ? "true" : "false"}
    >
      <div
        id={contentId}
        class={SPOILER_PARTS.content}
        style={{ "--acme-spoiler-max-lines": String(props.maxLines ?? 3) }}
      >
        {props.children}
      </div>
      <button
        type="button"
        class={SPOILER_PARTS.toggle}
        aria-expanded={isExpanded() ? "true" : "false"}
        aria-controls={contentId}
        onClick={toggle}
      >
        {isExpanded()
          ? (props.collapseLabel ?? labels().showLess)
          : (props.expandLabel ?? labels().showMore)}
      </button>
    </div>
  );
}
