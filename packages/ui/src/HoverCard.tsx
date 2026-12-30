import {
  classes,
  closeHoverCardWithFocus,
  isControlled,
  enterHoverCard,
  hoverCardTriggerProps,
  hoverCardOptions,
  type HoverCardBaseProps,
  leaveHoverCard,
  rootAttributes,
} from "@acme/ui-core";
import * as hoverCard from "@zag-js/hover-card";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { type ReactNode, useEffect, useEffectEvent, useId, useRef } from "react";
import { useControllable } from "./controllable.ts";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { TriggerContext, useProvideTrigger } from "./trigger.ts";

/** `className` and `style` are for the hover card's surface, not for its trigger. */
export type HoverCardProps = HoverCardBaseProps &
  RootProps & {
    /** The control that opens it: a Button, an IconButton or a Link. */
    trigger: ReactNode;
    /** Called with whether it is open, as it opens and closes. */
    onOpenChange?: (open: boolean) => void;
    /** What it holds: a few lines of text, a short form, actions. */
    children?: ReactNode;
  };

/** Rich preview content opened by hover or keyboard focus. */
export function HoverCard(props: HoverCardProps) {
  const { trigger, onOpenChange, children } = props;
  const [open, setOpen] = useControllable(
    isControlled(props, "open"),
    props.open,
    props.defaultOpen ?? false,
    onOpenChange,
  );
  const content = useRef<HTMLElement>(null);
  const id = useId();
  const service = useMachine(hoverCard.machine, {
    id,
    // The surface's id is the app's when it gives one, and the trigger's `aria-controls`
    // follows it.
    ids: { content: props.id },
    open: open ?? false,
    ...hoverCardOptions(props, props.id ?? `${id}:content`, setOpen),
  });
  const api = hoverCard.connect(service, normalizeProps);
  const provided = useProvideTrigger(
    mergeProps(api.getTriggerProps(), {
      className: "acme-hover-card__trigger",
      ...hoverCardTriggerProps(props.id ?? `${id}:content`, api.open),
      onKeyDown: enterHoverCard,
    }),
    mergeProps,
  );
  const contentId = props.id ?? `${id}:content`;
  const close = useEffectEvent(() => setOpen(false));
  useEffect(
    () => (api.open ? closeHoverCardWithFocus(contentId, close) : undefined),
    [api.open, contentId],
  );
  const present = usePresence(api.open, () => [content.current]);
  return (
    <>
      <TriggerContext value={provided}>{trigger}</TriggerContext>
      {present && (
        <Portal>
          {/* Nothing inside opens an overlay from a control outside it. */}
          <TriggerContext value={null}>
            <div {...api.getPositionerProps()} className="acme-hover-card__positioner">
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <section
                {...mergeProps(api.getContentProps(), {
                  ...rootAttributes(props),
                  className: classes("acme-hover-card", props.className),
                  style: props.style,
                  onKeyDown: leaveHoverCard,
                })}
                ref={content}
                hidden={false}
              >
                {children}
              </section>
            </div>
          </TriggerContext>
        </Portal>
      )}
    </>
  );
}
