import {
  classes,
  DESCRIPTION_LIST_PARTS,
  type DescriptionListBaseProps,
  descriptionListClass,
  rootPart,
} from "@acme/ui-core";
import { For } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { DescriptionItem, DescriptionListLayout } from "@acme/ui-core";

export type DescriptionListProps = DescriptionListBaseProps & RootProps;

const ROOT = rootPart("DescriptionList");

/** Displays structured term-and-description metadata pairs. */
export function DescriptionList(props: DescriptionListProps) {
  return (
    <dl
      {...rootAttributes(props)}
      class={classes(
        ROOT,
        descriptionListClass({ layout: props.layout, columns: props.columns }),
        props.class,
      )}
      style={props.style}
    >
      <For each={props.items}>
        {(item) => (
          <div class={DESCRIPTION_LIST_PARTS.item}>
            <dt class={DESCRIPTION_LIST_PARTS.term}>{item.term}</dt>
            <dd class={DESCRIPTION_LIST_PARTS.description}>{item.description}</dd>
          </div>
        )}
      </For>
    </dl>
  );
}
