import {
  classes,
  rootPart,
  type TextBaseProps,
  textClass,
  textStyle,
  textVariantAttributes,
} from "@acme/ui-core";
import { dynamic, type ValidComponent } from "@solidjs/web";
import type { Element } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export {
  type CustomTextVariant,
  defineTextVariant,
  isCustomTextVariant,
  type TextAppearanceSpec,
  type TextColorRef,
  type TextFontFamilyRef,
  type TextFontSizeRef,
  type TextFontWeightRef,
  type TextLineHeightRef,
  type TextTone,
  type TextVariant,
  type TextVariantStyle,
} from "@acme/ui-core";

export type TextProps = TextBaseProps &
  RootProps & {
    /** The element to render. Pick it for the document outline (`h1`, `h2`, `p`), not for looks. */
    as?: ValidComponent;
    children: Element;
  };

const ROOT = rootPart("Text");

function mergeStyle(
  extra: Record<string, string> | undefined,
  own: RootProps["style"],
): RootProps["style"] {
  if (!extra) return own;
  // Solid's style object requires kebab-case CSS property names.
  const kebabExtra = Object.fromEntries(
    Object.entries(extra).map(([key, value]) => [
      key.replaceAll(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`),
      value,
    ]),
  );
  if (typeof own === "string") {
    const decls = Object.entries(kebabExtra)
      .map(([key, value]) => `${key}: ${value}`)
      .join("; ");
    return `${decls}; ${own}`;
  }
  return { ...kebabExtra, ...own } as RootProps["style"];
}

export function Text(props: TextProps) {
  const Tag = dynamic(() => props.as ?? "p");
  const defaults = useDefaults("Text");
  const variant = () => props.variant ?? defaults().variant;
  const tone = () => props.tone ?? defaults().tone;
  const hasExplicitTone = () => props.tone !== undefined;
  return (
    <Tag
      {...textVariantAttributes(variant())}
      {...rootAttributes(props)}
      class={classes(
        ROOT,
        textClass({
          variant: variant(),
          tone: tone(),
          hasExplicitTone: hasExplicitTone(),
        }),
        props.class,
      )}
      style={mergeStyle(
        textStyle(variant(), hasExplicitTone() ? props.tone : undefined),
        props.style,
      )}
    >
      {props.children}
    </Tag>
  );
}
