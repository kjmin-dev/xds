import {
  type BadgeBaseProps,
  badgeClass,
  badgeDotClass,
  badgeStyle,
  badgeToneAttributes,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { CSSProperties, ReactNode } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";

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
    children: ReactNode;
  };

/**
 * A short status or category. The words carry the meaning; the color only reinforces it, so a
 * badge still reads for someone who cannot tell the tones apart. `dot` adds a small mark for
 * live states such as "connected", and `icon` a drawing in front of the words.
 */
export function Badge(props: BadgeProps) {
  const defaults = useDefaults("Badge");
  const { dot = false, icon, className, style, children } = props;
  const tone = props.tone ?? defaults.tone;
  const toneStyle = badgeStyle(tone);
  return (
    <span
      {...badgeToneAttributes(tone)}
      {...rootAttributes(props)}
      className={classes(rootPart("Badge"), badgeClass(tone), className)}
      style={toneStyle ? { ...(toneStyle as CSSProperties), ...style } : style}
    >
      {dot && <span aria-hidden className={badgeDotClass} />}
      {icon && <Icon name={icon} size="xs" />}
      {children}
    </span>
  );
}
