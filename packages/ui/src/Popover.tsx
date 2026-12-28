import { space } from "@acme/tokens";
import { x } from "@acme/tokens/icons";
import {
  classes,
  focusOnOpen,
  isControlled,
  leaveEscapeToFields,
  POPOVER_PARTS,
  type PopoverBaseProps,
  readCssPx,
  rootAttributes,
} from "@acme/ui-core";
import * as popover from "@zag-js/popover";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { type ReactNode, useId, useRef } from "react";
import { useControllable } from "./controllable.ts";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { TriggerContext, useProvideTrigger } from "./trigger.ts";

/** `className` and `style` are for the popover's surface, not for its trigger. */
export type PopoverProps = PopoverBaseProps &
  RootProps & {
    /** The control that opens it: a Button or an IconButton. */
    trigger: ReactNode;
    /** Called with whether it is open, as it opens and closes. */
    onOpenChange?: (open: boolean) => void;
    /** What it holds: a few lines of text, a short form, actions. */
    children?: ReactNode;
  };

/**
 * A surface that opens beside the control that opens it, for details or a short task that do
 * not need the whole screen: a press outside, Escape or its close button closes it, and the
 * focus goes back to the trigger. It is a dialog named by its title, and not modal: the page
 * stays as it is behind it. Without `open` it keeps its own, from `defaultOpen`.
 */
export function Popover(props: PopoverProps) {
  const { trigger, title, placement = "bottom", closeLabel, onOpenChange, children } = props;
  const labels = useLabels();
  const [open, setOpen] = useControllable(
    isControlled(props, "open"),
    props.open,
    props.defaultOpen ?? false,
    onOpenChange,
  );
  const content = useRef<HTMLElement>(null);
  const service = useMachine(popover.machine, {
    id: useId(),
    // The surface's id is the app's when it gives one, and the trigger's `aria-controls`
    // follows it.
    ids: { content: props.id },
    open: open ?? false,
    onOpenChange: (details) => setOpen(details.open),
    positioning: { placement, gutter: readCssPx(null, "--acme-space-1", space[1]) },
    onEscapeKeyDown: leaveEscapeToFields,
    // The surface itself rather than its first control: a screen reader then reads the title
    // first, and the close button is the next stop.
    initialFocusEl: () => focusOnOpen(content.current),
  });
  const api = popover.connect(service, normalizeProps);
  const provided = useProvideTrigger(
    // Added to the control's own class; the trigger looks pressed while it is open.
    mergeProps(api.getTriggerProps(), { className: POPOVER_PARTS.trigger }),
    mergeProps,
  );
  const present = usePresence(api.open, () => [content.current]);
  return (
    <>
      <TriggerContext value={provided}>{trigger}</TriggerContext>
      {present && (
        <Portal>
          {/* Nothing inside opens an overlay from a control outside it. */}
          <TriggerContext value={null}>
            <div {...api.getPositionerProps()} className={POPOVER_PARTS.positioner}>
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <section
                {...mergeProps(api.getContentProps(), {
                  ...rootAttributes(props),
                  className: classes("acme-popover", props.className),
                  style: props.style,
                })}
                ref={content}
                hidden={false}
              >
                <div className={POPOVER_PARTS.header}>
                  <h2 {...api.getTitleProps()} className={POPOVER_PARTS.title}>
                    {title}
                  </h2>
                  <IconButton
                    icon={x}
                    label={closeLabel ?? labels.close}
                    variant="ghost"
                    size="sm"
                    className={POPOVER_PARTS.close}
                    onPress={() => api.setOpen(false)}
                  />
                </div>
                {children != null && <div className={POPOVER_PARTS.body}>{children}</div>}
              </section>
            </div>
          </TriggerContext>
        </Portal>
      )}
    </>
  );
}
