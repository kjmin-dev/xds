import {
  classes,
  closeHoverCardWithFocus,
  isControlled,
  enterHoverCard,
  hoverCardTriggerProps,
  hoverCardOptions,
  type HoverCardBaseProps,
  leaveHoverCard,
} from "@acme/ui-core";
import * as hoverCard from "@zag-js/hover-card";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, type Element, Show } from "solid-js";
import { createControllable } from "./controllable.ts";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { provideTrigger, TriggerContext, type TriggerProps } from "./trigger.ts";
import { withStyle } from "./zag-style.ts";

/** `class` and `style` are for the hover card's surface, not for its trigger. */
export type HoverCardProps = HoverCardBaseProps &
  RootProps & {
    /** The control that opens it: a Button, an IconButton or a Link. */
    trigger: Element;
    /** Called with whether it is open, as it opens and closes. */
    onOpenChange?: (open: boolean) => void;
    /** What it holds: a few lines of text, a short form, actions. */
    children?: Element;
  };

/** Rich preview content opened by hover or keyboard focus. */
export function HoverCard(props: HoverCardProps) {
  const id = createUniqueId();
  const open = createControllable<boolean | undefined>({
    controlled: () => isControlled(props, "open"),
    value: () => props.open,
    defaultValue: () => props.defaultOpen ?? false,
    onChange: (next) => props.onOpenChange?.(next ?? false),
  });
  let content: HTMLElement | undefined;
  const service = useMachine(hoverCard.machine, () => ({
    id,
    // The app's id goes on the surface, where Zag looks for it by this one.
    ids: { content: props.id },
    open: open.value() ?? false,
    ...hoverCardOptions(props, props.id ?? `${id}:content`, open.set),
  }));
  const api = createMemo(() => hoverCard.connect(service, normalizeProps));
  const trigger = provideTrigger(
    () =>
      mergeProps(api().getTriggerProps() as TriggerProps, {
        class: "acme-hover-card__trigger",
        ...hoverCardTriggerProps(props.id ?? `${id}:content`, api().open),
        onKeyDown: enterHoverCard,
      }) as TriggerProps,
    mergeProps,
  );
  const contentProps = withStyle(
    () => mergeProps(api().getContentProps(), { onKeyDown: leaveHoverCard }),
    () => props.style,
    rootAttributes(props),
  );
  createEffect(
    createMemo(() => (api().open ? (props.id ?? `${id}:content`) : undefined)),
    (openId) => (openId ? closeHoverCardWithFocus(openId, () => open.set(false)) : undefined),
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
            <div {...api().getPositionerProps()} class="acme-hover-card__positioner">
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <section
                {...contentProps}
                ref={(element) => (content = element)}
                hidden={false}
                class={classes("acme-hover-card", props.class)}
              >
                {props.children}
              </section>
            </div>
          </TriggerContext>
        </Portal>
      </Show>
    </>
  );
}
