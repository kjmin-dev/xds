import {
  classes,
  isControlled,
  rootPart,
  SPOILER_PARTS,
  type SpoilerBaseProps,
  watchSpoiler,
} from "@acme/ui-core";
import { createEffect, createSignal, createUniqueId, type Element, Show } from "solid-js";
import { createControllable } from "./controllable.ts";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type SpoilerProps = SpoilerBaseProps &
  RootProps & {
    children: Element;
    onExpandedChange?: (expanded: boolean) => void;
  };

const ROOT = rootPart("Spoiler");

/**
 * Cuts long content off after a number of lines, with a toggle that shows the rest. Content that
 * fits has no toggle. Without `expanded` it keeps its own state, from `defaultExpanded`.
 */
export function Spoiler(props: SpoilerProps) {
  const labels = useLabels();
  const contentId = createUniqueId();
  const [content, setContent] = createSignal<HTMLDivElement>();
  const [clamped, setClamped] = createSignal(false);
  const expanded = createControllable({
    controlled: () => isControlled(props, "expanded"),
    value: () => props.expanded ?? false,
    defaultValue: () => props.defaultExpanded ?? false,
    onChange: (next) => props.onExpandedChange?.(next),
  });
  createEffect(content, (element) => (element ? watchSpoiler(element, setClamped) : undefined));

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-expanded={expanded.value() ? "true" : "false"}
    >
      <div
        ref={setContent}
        id={contentId}
        class={SPOILER_PARTS.content}
        style={{ "--acme-spoiler-max-lines": String(props.maxLines ?? 3) }}
      >
        {props.children}
      </div>
      <Show when={clamped()}>
        <button
          type="button"
          class={SPOILER_PARTS.toggle}
          aria-expanded={expanded.value() ? "true" : "false"}
          aria-controls={contentId}
          onClick={() => expanded.set(!expanded.value())}
        >
          {expanded.value()
            ? (props.collapseLabel ?? labels().showLess)
            : (props.expandLabel ?? labels().showMore)}
        </button>
      </Show>
    </div>
  );
}
