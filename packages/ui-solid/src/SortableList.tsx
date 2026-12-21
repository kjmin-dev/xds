import { arrowDown, arrowUp } from "@acme/tokens/icons";
import {
  classes,
  reorderSortableIds,
  rootPart,
  SORTABLE_LIST_PARTS,
  type SortableListBaseProps,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { SortableListItem } from "@acme/ui-core";

export type SortableListProps = SortableListBaseProps &
  RootProps & {
    onReorder?: (ids: string[]) => void;
  };

const ROOT = rootPart("SortableList");

export function SortableList(props: SortableListProps) {
  const labels = useLabels();
  const upLabel = () => props.moveUpLabel ?? labels().moveUp;
  const downLabel = () => props.moveDownLabel ?? labels().moveDown;

  return (
    <ul
      {...rootAttributes(props)}
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <For each={props.items}>
        {(item, index) => {
          const itemDisabled = () => Boolean(props.disabled || item.disabled);
          return (
            <li
              class={SORTABLE_LIST_PARTS.item}
              data-disabled={itemDisabled() ? "true" : undefined}
            >
              <div class={SORTABLE_LIST_PARTS.text}>
                <span class={SORTABLE_LIST_PARTS.label}>{item.label}</span>
                <Show when={item.description}>
                  {(desc) => <span class={SORTABLE_LIST_PARTS.description}>{desc()}</span>}
                </Show>
              </div>
              <div class={SORTABLE_LIST_PARTS.actions}>
                <button
                  type="button"
                  class={SORTABLE_LIST_PARTS.moveButton}
                  aria-label={`${upLabel()} ${item.label}`}
                  disabled={itemDisabled() || index() === 0}
                  onClick={() =>
                    props.onReorder?.(reorderSortableIds(props.items, index(), index() - 1))
                  }
                >
                  <Icon icon={arrowUp} size="sm" />
                </button>
                <button
                  type="button"
                  class={SORTABLE_LIST_PARTS.moveButton}
                  aria-label={`${downLabel()} ${item.label}`}
                  disabled={itemDisabled() || index() === props.items.length - 1}
                  onClick={() =>
                    props.onReorder?.(reorderSortableIds(props.items, index(), index() + 1))
                  }
                >
                  <Icon icon={arrowDown} size="sm" />
                </button>
              </div>
            </li>
          );
        }}
      </For>
    </ul>
  );
}
