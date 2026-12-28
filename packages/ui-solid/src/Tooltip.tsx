import { motion, space } from "@acme/tokens";
import {
  classes,
  readCssMs,
  readCssPx,
  type TooltipBaseProps,
  tooltipClass,
  tooltipEndSide,
  type WritingDirection,
  tooltipStyle,
  tooltipVariantAttributes,
  type TooltipVariantStyle,
} from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import * as tooltip from "@zag-js/tooltip";
import { createMemo, createUniqueId, type Element, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { provideTrigger, TriggerContext, type TriggerProps } from "./trigger.ts";
import { withStyle } from "./zag-style.ts";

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

export type TooltipProps = TooltipBaseProps &
  RootProps & {
    /** The control it describes: a Button, an IconButton or a Link. */
    children: Element;
  };

/**
 * Names a control when the pointer rests on it or the keyboard focuses it. It appears after a
 * short wait under a pointer and at once on keyboard focus, and goes when the pointer leaves,
 * focus leaves, or Escape is pressed.
 *
 * It describes the control and is not its name: an IconButton still needs its `label`. It
 * never holds anything pressable, and touch input has no hover, so nothing may depend on it.
 *
 * Its `class` and `style` are the tooltip's, not the control's, and it is in the page only
 * while it shows.
 */
function mergeStyle(
  variant: TooltipVariantStyle | undefined,
  appStyle: RootProps["style"],
): RootProps["style"] {
  const vars = tooltipStyle(variant);
  if (!vars) return appStyle;
  if (typeof appStyle === "string") {
    const own = Object.entries(vars)
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
    return `${own};${appStyle}`;
  }
  return { ...(vars as Exclude<RootProps["style"], string | undefined>), ...appStyle };
}

export function Tooltip(props: TooltipProps) {
  const defaults = useDefaults("Tooltip");
  return (
    <Overlay
      variant={props.variant ?? defaults().variant}
      label={props.label}
      shortcut={props.shortcut}
      placement={() => props.placement ?? "top"}
      {...rootAttributes(props)}
      class={props.class}
      style={props.style}
    >
      {props.children}
    </Overlay>
  );
}

/**
 * A Tooltip at the end edge of its control instead of above or below it: a collapsed Sidebar
 * names its icons on the side of the content, where they do not cover their neighbours. Only
 * for this package's own components: the index does not export it.
 */
export function TooltipBeside(props: {
  label: string;
  /** The direction around it: the page's without one. */
  direction?: WritingDirection;
  children: Element;
}) {
  return (
    <Overlay
      variant="standard"
      label={props.label}
      placement={() => tooltipEndSide(props.direction)}
    >
      {props.children}
    </Overlay>
  );
}

/** The root element is the tooltip itself, which is in the page only while it shows. */
function Overlay(
  props: RootProps & {
    variant?: TooltipVariantStyle | undefined;
    label: string;
    shortcut?: string | undefined;
    placement: () => tooltip.Placement;
    children: Element;
  },
) {
  const id = createUniqueId();
  const service = useMachine(tooltip.machine, () => ({
    id,
    // The app's id goes on the tooltip, where Zag looks for it by this one.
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
    positioning: {
      placement: props.placement(),
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
  }));
  const api = createMemo(() => tooltip.connect(service, normalizeProps));
  const trigger = provideTrigger(() => api().getTriggerProps() as TriggerProps, mergeProps);
  const contentProps = withStyle(
    () => api().getContentProps(),
    () => mergeStyle(props.variant, props.style),
    rootAttributes(props),
  );
  let content: HTMLDivElement | undefined;
  const present = createPresence(
    () => api().open,
    () => [content],
  );
  return (
    <>
      <TriggerContext value={trigger}>{props.children}</TriggerContext>
      <Show when={present()}>
        <Portal>
          <TriggerContext value={null}>
            <div {...api().getPositionerProps()} class="acme-tooltip__positioner">
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <div
                {...tooltipVariantAttributes(props.variant)}
                {...contentProps}
                ref={(element) => (content = element)}
                hidden={false}
                class={classes(tooltipClass(props.variant), props.class)}
              >
                {props.label}
                <Show when={props.shortcut}>
                  {(shortcut) => <kbd class="acme-tooltip__shortcut">{shortcut()}</kbd>}
                </Show>
              </div>
            </div>
          </TriggerContext>
        </Portal>
      </Show>
    </>
  );
}
