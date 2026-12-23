import {
  classes,
  nameLabel,
  rootPart,
  STAT_CARD_PARTS,
  type StatCardBaseProps,
} from "@acme/ui-core";
import { Show } from "solid-js";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { Sparkline } from "./Sparkline.tsx";

export type { StatDeltaTone } from "@acme/ui-core";

export type StatCardProps = StatCardBaseProps & RootProps;

const ROOT = rootPart("StatCard");

/** Displays a KPI metric with a label, tabular-numeral value, optional delta, description, and sparkline. */
export function StatCard(props: StatCardProps) {
  const labels = useLabels();
  const deltaTone = () => props.deltaTone ?? "neutral";
  const sparkTone = () =>
    deltaTone() === "success" ? "success" : deltaTone() === "danger" ? "danger" : "accent";

  return (
    <section
      {...rootAttributes(props)}
      class={classes(ROOT, STAT_CARD_PARTS.root, props.class)}
      style={props.style}
    >
      <div class={STAT_CARD_PARTS.header}>
        <span class={STAT_CARD_PARTS.label}>{props.label}</span>
      </div>
      <div class={STAT_CARD_PARTS.body}>
        <div class={STAT_CARD_PARTS.valueRow}>
          <span class={STAT_CARD_PARTS.value}>{props.value}</span>
          <Show when={props.delta}>
            <span class={`${STAT_CARD_PARTS.delta} ${STAT_CARD_PARTS.delta}--${deltaTone()}`}>
              {props.delta}
            </span>
          </Show>
        </div>
        <Show when={props.sparkline && props.sparkline.length > 0}>
          <Sparkline
            data={props.sparkline ?? []}
            label={nameLabel(labels().trend, props.label)}
            tone={sparkTone()}
            class={STAT_CARD_PARTS.sparkline}
          />
        </Show>
      </div>
      <Show when={props.description}>
        <p class={STAT_CARD_PARTS.description}>{props.description}</p>
      </Show>
    </section>
  );
}
