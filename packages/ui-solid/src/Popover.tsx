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
} from "@acme/ui-core";
import * as popover from "@zag-js/popover";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, type Element, Show } from "solid-js";
import { createControllable } from "./controllable.ts";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { provideTrigger, TriggerContext, type TriggerProps } from "./trigger.ts";
import { withStyle } from "./zag-style.ts";

/** `class` and `style` are for the popover's surface, not for its trigger. */
export type PopoverProps = PopoverBaseProps &
  RootProps & {
    /** The control that opens it: a Button or an IconButton. */
    trigger: Element;
    /** Called with whether it is open, as it opens and closes. */
    onOpenChange?: (open: boolean) => void;
    /** What it holds: a few lines of text, a short form, actions. */
    children?: Element;
  };

/**
 * A surface that opens beside the control that opens it, for details or a short task that do
 * not need the whole screen: a press outside, Escape or its close button closes it, and the
 * focus goes back to the trigger. It is a dialog named by its title, and not modal: the page
 * stays as it is behind it. Without `open` it keeps its own, from `defaultOpen`.
 */
export function Popover(props: PopoverProps) {
  const id = createUniqueId();
  const labels = useLabels();
  const open = createControllable<boolean | undefined>({
    controlled: () => isControlled(props, "open"),
    value: () => props.open,
    defaultValue: () => props.defaultOpen ?? false,
    onChange: (next) => props.onOpenChange?.(next ?? false),
  });
  let content: HTMLElement | undefined;
  const service = useMachine(popover.machine, () => ({
    id,
    // The app's id goes on the surface, where Zag looks for it by this one.
    ids: { content: props.id },
    open: open.value() ?? false,
    onOpenChange: (details: popover.OpenChangeDetails) => open.set(details.open),
    positioning: {
      placement: props.placement ?? "bottom",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onEscapeKeyDown: leaveEscapeToFields,
    // The surface itself rather than its first control: a screen reader then reads the title
    // first, and the close button is the next stop.
    initialFocusEl: () => focusOnOpen(content),
  }));
  const api = createMemo(() => popover.connect(service, normalizeProps));
  const trigger = provideTrigger(
    // Added to the control's own class; the trigger looks pressed while it is open.
    () =>
      mergeProps(api().getTriggerProps() as TriggerProps, {
        class: POPOVER_PARTS.trigger,
      }) as TriggerProps,
    mergeProps,
  );
  const contentProps = withStyle(
    () => api().getContentProps(),
    () => props.style,
    rootAttributes(props),
  );
  const present = createPresence(
    () => api().open,
    () => [content],
  );
  return (
    <>
      <TriggerContext value={trigger}>{props.trigger}</TriggerContext>
      <Show when={present()}>
        <Portal>
          {/* Nothing inside opens an overlay from a control outside it. */}
          <TriggerContext value={null}>
            <div {...api().getPositionerProps()} class={POPOVER_PARTS.positioner}>
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <section
                {...contentProps}
                ref={(element) => (content = element)}
                hidden={false}
                class={classes("acme-popover", props.class)}
              >
                <div class={POPOVER_PARTS.header}>
                  <h2 {...api().getTitleProps()} class={POPOVER_PARTS.title}>
                    {props.title}
                  </h2>
                  <IconButton
                    icon={x}
                    label={props.closeLabel ?? labels().close}
                    variant="ghost"
                    size="sm"
                    class={POPOVER_PARTS.close}
                    onPress={() => api().setOpen(false)}
                  />
                </div>
                <Show when={props.children != null}>
                  <div class={POPOVER_PARTS.body}>{props.children}</div>
                </Show>
              </section>
            </div>
          </TriggerContext>
        </Portal>
      </Show>
    </>
  );
}
