import {
  CARD_PARTS,
  type CardBaseProps,
  cardClass,
  cardMediaClass,
  cardStyle,
  cardVariantAttributes,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { CSSProperties, ReactNode } from "react";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export {
  type CardAppearanceSpec,
  type CardBorderWidthRef,
  type CardColorRef,
  type CardRadiusRef,
  type CardShadowRef,
  type CardStateSpec,
  type CardVariant,
  type CardVariantStyle,
  type CustomCardVariant,
  defineCardVariant,
  isCustomCardVariant,
} from "@acme/ui-core";

export type CardProps = CardBaseProps &
  RootProps & {
    /** Sit across from the title. A pressable card takes none: it is one button already. */
    actions?: ReactNode;
    /** A picture or a drawing at the top, running edge to edge above the padding. */
    media?: ReactNode;
    /** Makes the whole card one button. Put no other control inside it then. */
    onPress?: () => void;
    children?: ReactNode;
  };

/**
 * A surface that groups related content. A hairline outline and a trace of shadow lift it off
 * the page; in dark mode, where shadows barely show, the lighter fill does that. `title`
 * renders as a heading; `actions` sit across from it.
 */
export function Card(props: CardProps) {
  const defaults = useDefaults("Card");
  const {
    title,
    description,
    actions,
    media,
    flush = false,
    onPress,
    selected,
    className,
    style,
    children,
  } = props;
  const variant = props.variant ?? defaults.variant;
  const variantStyle = cardStyle(variant);
  const mergedStyle = variantStyle ? { ...(variantStyle as CSSProperties), ...style } : style;
  const surface = classes(
    rootPart("Card"),
    cardClass({ variant, selected, flush, pressable: onPress !== undefined }),
    className,
  );
  // A button may hold only phrasing content, so inside one the parts are spans. Its heading
  // would not be reachable as a heading anyway: a button reads as its text.
  const [Header, Box, Title, Line] = onPress
    ? (["span", "span", "span", "span"] as const)
    : (["header", "div", "h2", "p"] as const);
  const parts = (
    <>
      {media != null && <Box className={cardMediaClass(flush)}>{media}</Box>}
      {(title || description || (actions && !onPress)) && (
        <Header className={CARD_PARTS.header}>
          <Box className={CARD_PARTS.heading}>
            {title && <Title className={CARD_PARTS.title}>{title}</Title>}
            {description && <Line className={CARD_PARTS.description}>{description}</Line>}
          </Box>
          {actions && !onPress && <div className={CARD_PARTS.actions}>{actions}</div>}
        </Header>
      )}
      {children}
    </>
  );
  const content = flush ? <Box className={CARD_PARTS.flush}>{parts}</Box> : parts;
  if (!onPress) {
    return (
      <section
        {...cardVariantAttributes(variant)}
        {...rootAttributes(props)}
        {...(selected ? { "aria-current": "true" as const } : {})}
        className={surface}
        style={mergedStyle}
      >
        {content}
      </section>
    );
  }
  return (
    <button
      {...cardVariantAttributes(variant)}
      {...rootAttributes(props)}
      type="button"
      onClick={onPress}
      {...(selected === undefined ? {} : { "aria-pressed": selected })}
      className={surface}
      style={mergedStyle}
    >
      {content}
    </button>
  );
}
