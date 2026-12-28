import { chevronDown } from "@acme/tokens/icons";
import {
  COLLAPSIBLE_PARTS,
  type CollapsibleBaseProps,
  classes,
  isControlled,
  rootPart,
} from "@acme/ui-core";
import { createSignal, createUniqueId, type Element } from "solid-js";
import { Icon } from "./Icon.tsx";
import { createPanel } from "./panel.ts";
import { type RootProps, rootAttributes } from "./root.ts";

export type CollapsibleProps = CollapsibleBaseProps &
  RootProps & {
    children?: Element;
    onOpenChange?: (open: boolean) => void;
  };

const ROOT = rootPart("Collapsible");

/**
 * Single-region disclosure toggled by a header button. A closed body is hidden, but the browser's
 * find in page still opens it unless it is `disabled`.
 */
export function Collapsible(props: CollapsibleProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = createSignal(props.defaultOpen ?? false);
  const open = () => (isControlled(props, "open") ? Boolean(props.open) : uncontrolledOpen());
  const panelId = createUniqueId();
  const triggerId = createUniqueId();

  const toggle = () => {
    if (props.disabled) return;
    const next = !open();
    if (!isControlled(props, "open")) setUncontrolledOpen(next);
    props.onOpenChange?.(next);
  };

  const panel = createPanel(
    open,
    () => {
      if (!open()) toggle();
    },
    () => !props.disabled,
  );

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-open={open() ? "true" : "false"}
    >
      <button
        id={triggerId}
        type="button"
        class={COLLAPSIBLE_PARTS.trigger}
        aria-expanded={open() ? "true" : "false"}
        aria-controls={panelId}
        disabled={props.disabled}
        onClick={toggle}
      >
        <span class={COLLAPSIBLE_PARTS.title}>{props.title}</span>
        <span class={COLLAPSIBLE_PARTS.chevron} aria-hidden="true">
          <Icon icon={chevronDown} size="sm" />
        </span>
      </button>
      {/* A group and not a region, as an Accordion's body is: a page of these would fill the list
          of landmarks. */}
      <div
        id={panelId}
        ref={panel.ref}
        hidden={panel.hidden}
        role="group"
        aria-labelledby={triggerId}
        aria-hidden={open() ? undefined : "true"}
        class={COLLAPSIBLE_PARTS.panel}
      >
        <div class={COLLAPSIBLE_PARTS.content}>{props.children}</div>
      </div>
    </div>
  );
}
