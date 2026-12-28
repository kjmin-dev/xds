import { chevronDown } from "@acme/tokens/icons";
import {
  COLLAPSIBLE_PARTS,
  type CollapsibleBaseProps,
  classes,
  isControlled,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type ReactNode, useId, useState } from "react";
import { Icon } from "./Icon.tsx";
import { usePanel } from "./panel.ts";
import type { RootProps } from "./root.ts";

export type CollapsibleProps = CollapsibleBaseProps &
  RootProps & {
    children?: ReactNode;
    onOpenChange?: (open: boolean) => void;
  };

/**
 * Single-region disclosure toggled by a header button. A closed body is hidden, but the browser's
 * find in page still opens it unless it is `disabled`.
 */
export function Collapsible(props: CollapsibleProps) {
  const {
    title,
    defaultOpen = false,
    disabled = false,
    children,
    onOpenChange,
    className,
    style,
  } = props;
  const controlled = isControlled(props, "open");
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const open = controlled ? Boolean(props.open) : uncontrolledOpen;
  const panelId = useId();
  const triggerId = useId();

  const toggle = () => {
    if (disabled) return;
    const next = !open;
    if (!controlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const { panelRef, hidden } = usePanel(
    open,
    () => {
      if (!open) toggle();
    },
    !disabled,
  );

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("Collapsible"), className)}
      style={style}
      data-open={open ? "true" : "false"}
    >
      <button
        id={triggerId}
        type="button"
        className={COLLAPSIBLE_PARTS.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        disabled={disabled}
        onClick={toggle}
      >
        <span className={COLLAPSIBLE_PARTS.title}>{title}</span>
        <span className={COLLAPSIBLE_PARTS.chevron} aria-hidden="true">
          <Icon icon={chevronDown} size="sm" />
        </span>
      </button>
      {/* A group and not a region, as an Accordion's body is: a page of these would fill the list
          of landmarks. */}
      <div
        id={panelId}
        ref={panelRef}
        hidden={hidden}
        role="group"
        aria-labelledby={triggerId}
        aria-hidden={open ? undefined : true}
        className={COLLAPSIBLE_PARTS.panel}
      >
        <div className={COLLAPSIBLE_PARTS.content}>{children}</div>
      </div>
    </div>
  );
}
