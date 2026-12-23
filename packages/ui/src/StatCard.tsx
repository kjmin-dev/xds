import {
  classes,
  nameLabel,
  rootAttributes,
  rootPart,
  STAT_CARD_PARTS,
  type StatCardBaseProps,
} from "@acme/ui-core";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
import { Sparkline } from "./Sparkline.tsx";

export type { StatDeltaTone } from "@acme/ui-core";

export type StatCardProps = StatCardBaseProps & RootProps;

/** Displays a KPI metric with a label, tabular-numeral value, optional delta, description, and sparkline. */
export function StatCard(props: StatCardProps) {
  const {
    label,
    value,
    delta,
    deltaTone = "neutral",
    description,
    sparkline,
    className,
    style,
  } = props;
  const labels = useLabels();
  const sparkTone =
    deltaTone === "success" ? "success" : deltaTone === "danger" ? "danger" : "accent";

  return (
    <section
      {...rootAttributes(props)}
      className={classes(rootPart("StatCard"), STAT_CARD_PARTS.root, className)}
      style={style}
    >
      <div className={STAT_CARD_PARTS.header}>
        <span className={STAT_CARD_PARTS.label}>{label}</span>
      </div>
      <div className={STAT_CARD_PARTS.body}>
        <div className={STAT_CARD_PARTS.valueRow}>
          <span className={STAT_CARD_PARTS.value}>{value}</span>
          {delta && (
            <span className={`${STAT_CARD_PARTS.delta} ${STAT_CARD_PARTS.delta}--${deltaTone}`}>
              {delta}
            </span>
          )}
        </div>
        {sparkline && sparkline.length > 0 && (
          <Sparkline
            data={sparkline}
            label={nameLabel(labels.trend, label)}
            tone={sparkTone}
            className={STAT_CARD_PARTS.sparkline}
          />
        )}
      </div>
      {description && <p className={STAT_CARD_PARTS.description}>{description}</p>}
    </section>
  );
}
