import { x } from "@acme/tokens/icons";
import {
  BANNER_PARTS,
  type BannerBaseProps,
  bannerClass,
  bannerIconClass,
  bannerIconPath,
  bannerIconStyle,
  bannerRole,
  bannerStyle,
  bannerToneAttributes,
  classes,
  rootPart,
} from "@acme/ui-core";
import { type Element, Show } from "solid-js";
import { Button } from "./Button.tsx";
import { useDefaults } from "./Defaults.tsx";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export {
  type BannerAppearanceSpec,
  type BannerBorderWidthRef,
  type BannerColorRef,
  type BannerTone,
  type BannerToneStyle,
  type CustomBannerTone,
  defineBannerTone,
  isCustomBannerTone,
} from "@acme/ui-core";

export type BannerProps = BannerBaseProps &
  RootProps & {
    /** What the person can do about the message. Drawn under it as a small secondary button. */
    action?: { label: string; onPress: () => void };
    /**
     * Shows a close control. The banner does not hide itself: the handler decides what happens
     * to it.
     */
    onDismiss?: () => void;
    children: Element;
  };

const ROOT = rootPart("Banner");

function mergeStyle(
  tone: BannerBaseProps["tone"],
  appStyle: RootProps["style"],
): RootProps["style"] {
  const vars = bannerStyle(tone);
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
 * A message about the whole view or a section of it. Each tone has its own icon shape, so the
 * tone does not depend on color. Problems (`warning`, `danger`) interrupt a screen reader;
 * `info` and `success` wait their turn.
 */
export function Banner(props: BannerProps) {
  const defaults = useDefaults("Banner");
  const labels = useLabels();
  const tone = () => props.tone ?? defaults().tone;
  return (
    <div
      {...bannerToneAttributes(tone())}
      {...rootAttributes(props)}
      role={bannerRole(tone())}
      class={classes(ROOT, bannerClass(tone()), props.class)}
      style={mergeStyle(tone(), props.style)}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class={bannerIconClass(tone())}
        style={bannerIconStyle(tone()) as Exclude<RootProps["style"], string | undefined>}
      >
        <path fill="currentColor" d={bannerIconPath(tone())} />
      </svg>
      <div class={BANNER_PARTS.body}>
        <Show when={props.title}>{(title) => <p class={BANNER_PARTS.title}>{title()}</p>}</Show>
        <div>{props.children}</div>
        <Show when={props.action}>
          {(action) => (
            <div class={BANNER_PARTS.action}>
              {/* Its variant is the banner's, not one the app gives its own buttons. */}
              <Button variant="secondary" size="sm" onPress={() => action().onPress()}>
                {action().label}
              </Button>
            </div>
          )}
        </Show>
      </div>
      <Show when={props.onDismiss}>
        <div class={BANNER_PARTS.dismiss}>
          <IconButton
            icon={x}
            label={props.dismissLabel ?? labels().dismiss}
            variant="ghost"
            size="sm"
            onPress={() => props.onDismiss?.()}
          />
        </div>
      </Show>
    </div>
  );
}
