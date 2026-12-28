import { motion, space } from "@acme/tokens";
import {
  classes,
  readCssMs,
  readCssPx,
  rootAttributes,
  type TooltipBaseProps,
  tooltipClass,
  tooltipEndSide,
  type WritingDirection,
  tooltipStyle,
  tooltipVariantAttributes,
  type TooltipVariantStyle,
} from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import * as tooltip from "@zag-js/tooltip";
import { type CSSProperties, type ReactNode, useId, useRef } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { TriggerContext, useProvideTrigger } from "./trigger.ts";

export {
  type CustomTooltipVariant,
  defineTooltipVariant,
  isCustomTooltipVariant,
  type TooltipAppearanceSpec,
  type TooltipBorderWidthRef,
  type TooltipColorRef,
  type TooltipRadiusRef,
  type TooltipShadowRef,
  type TooltipVariant,
  type TooltipVariantStyle,
} from "@acme/ui-core";

/** `className` and `style` are for the tooltip, not for the control it describes. */
export type TooltipProps = TooltipBaseProps &
  RootProps & {
    /** The control it describes: a Button, an IconButton or a Link. */
    children: ReactNode;
  };

/**
 * Names a control when the pointer rests on it or the keyboard focuses it. It appears after a
 * short wait under a pointer and at once on keyboard focus, and goes when the pointer leaves,
 * focus leaves, or Escape is pressed.
 *
 * It describes the control and is not its name: an IconButton still needs its `label`. It
 * never holds anything pressable, and touch input has no hover, so nothing may depend on it.
 */
export function Tooltip(props: TooltipProps) {
  const defaults = useDefaults("Tooltip");
  return (
    <Overlay
      {...props}
      variant={props.variant ?? defaults.variant}
      placement={props.placement ?? "top"}
    />
  );
}

/**
 * A Tooltip at the end edge of its control instead of above or below it: a collapsed Sidebar
 * names its icons on the side of the content, where they do not cover their neighbours. Only
 * for this package's own components: the index does not export it.
 */
export function TooltipBeside({
  label,
  direction,
  children,
}: {
  label: string;
  /** The direction around it: the page's without one. */
  direction?: WritingDirection;
  children: ReactNode;
}) {
  return (
    <Overlay label={label} variant="standard" placement={tooltipEndSide(direction)}>
      {children}
    </Overlay>
  );
}

function Overlay(
  props: RootProps & {
    variant?: TooltipVariantStyle | undefined;
    label: string;
    shortcut?: string | undefined;
    placement: tooltip.Placement;
    children: ReactNode;
  },
) {
  const { variant, label, shortcut, placement, className, style, children } = props;
  const variantStyle = tooltipStyle(variant);
  const mergedStyle = variantStyle ? { ...(variantStyle as CSSProperties), ...style } : style;
  const service = useMachine(tooltip.machine, {
    id: useId(),
    // The tooltip's id is the app's when it gives one, and the control's `aria-describedby`
    // follows it.
    ids: { content: props.id },
    openDelay: readCssMs(
      null,
      "--acme-motion-duration-tooltip-delay",
      motion.duration.tooltipDelay,
    ),
    closeDelay: 0,
    // The pointer can go from the control onto the tooltip, and it stays while the pointer is
    // there: whoever enlarges the screen reads it by moving over it (WCAG 1.4.13).
    interactive: true,
    // It stays and follows its control when the page scrolls, for as long as the control keeps
    // focus or the pointer. Tabbing to a control out of view scrolls the page, and a tooltip
    // closed by that scroll would never show for it.
    closeOnScroll: false,
    positioning: { placement, gutter: readCssPx(null, "--acme-space-1", space[1]) },
  });
  const api = tooltip.connect(service, normalizeProps);
  const trigger = useProvideTrigger(api.getTriggerProps(), mergeProps);
  const content = useRef<HTMLDivElement>(null);
  const present = usePresence(api.open, () => [content.current]);
  return (
    <>
      <TriggerContext value={trigger}>{children}</TriggerContext>
      {present && (
        <Portal>
          <TriggerContext value={null}>
            <div {...api.getPositionerProps()} className="acme-tooltip__positioner">
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <div
                {...mergeProps(api.getContentProps(), {
                  ...tooltipVariantAttributes(variant),
                  ...rootAttributes(props),
                  className: classes(tooltipClass(variant), className),
                  style: mergedStyle,
                })}
                ref={content}
                hidden={false}
              >
                {label}
                {shortcut && <kbd className="acme-tooltip__shortcut">{shortcut}</kbd>}
              </div>
            </div>
          </TriggerContext>
        </Portal>
      )}
    </>
  );
}
