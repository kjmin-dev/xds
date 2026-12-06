import {
  classes,
  rootAttributes,
  rootPart,
  type TextBaseProps,
  textClass,
  textStyle,
  textVariantAttributes,
} from "@acme/ui-core";
import type { CSSProperties, ElementType, ReactNode } from "react";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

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
    as?: ElementType;
    children: ReactNode;
  };

export function Text(props: TextProps) {
  const defaults = useDefaults("Text");
  const { as: Element = "p", className, style, children } = props;
  const variant = props.variant ?? defaults.variant;
  const tone = props.tone ?? defaults.tone;
  const hasExplicitTone = props.tone !== undefined;
  const variantStyle = textStyle(variant, hasExplicitTone ? props.tone : undefined);
  return (
    <Element
      {...textVariantAttributes(variant)}
      {...rootAttributes(props)}
      className={classes(
        rootPart("Text"),
        textClass({ variant, tone, hasExplicitTone }),
        className,
      )}
      style={variantStyle ? { ...(variantStyle as CSSProperties), ...style } : style}
    >
      {children}
    </Element>
  );
}
