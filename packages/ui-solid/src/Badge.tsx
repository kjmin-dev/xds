import {
  type BadgeBaseProps,
  badgeClass,
  badgeDotClass,
  badgeStyle,
  badgeToneAttributes,
  classes,
  rootPart,
} from "@acme/ui-core";
import { type Element, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export {
  type BadgeAppearanceSpec,
  type BadgeBorderWidthRef,
  type BadgeColorRef,
  type BadgeTone,
  type BadgeToneStyle,
  type CustomBadgeTone,
  defineBadgeTone,
  isCustomBadgeTone,
} from "@acme/ui-core";

export type BadgeProps = BadgeBaseProps &
  RootProps & {
    children: Element;
  };

const ROOT = rootPart("Badge");

function mergeStyle(
  tone: BadgeBaseProps["tone"],
  appStyle: RootProps["style"],
): RootProps["style"] {
  const vars = badgeStyle(tone);
  if (!vars) return appStyle;
  const kebab = Object.fromEntries(
    Object.entries(vars).map(([k, v]) => [k.replaceAll(/([A-Z])/g, "-$1").toLowerCase(), v]),
  );
  if (typeof appStyle === "string") {
    const own = Object.entries(kebab)
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
    return `${own};${appStyle}`;
  }
  return { ...(kebab as Exclude<RootProps["style"], string | undefined>), ...appStyle };
}

/**
 * A short status or category. The words carry the meaning; the color only reinforces it, so a
 * badge still reads for someone who cannot tell the tones apart. `dot` adds a small mark for
 * live states such as "connected", and `icon` a drawing in front of the words.
 */
export function Badge(props: BadgeProps) {
  const defaults = useDefaults("Badge");
  const tone = () => props.tone ?? defaults().tone;
  return (
    <span
      {...badgeToneAttributes(tone())}
      {...rootAttributes(props)}
      class={classes(ROOT, badgeClass(tone()), props.class)}
      style={mergeStyle(tone(), props.style)}
    >
      <Show when={props.dot}>
        <span aria-hidden="true" class={badgeDotClass} />
      </Show>
      <Show when={props.icon}>{(name) => <Icon name={name()} size="xs" />}</Show>
      {props.children}
    </span>
  );
}
