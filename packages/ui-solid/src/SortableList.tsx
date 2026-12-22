import { arrowDown, arrowUp, gripVertical } from "@acme/tokens/icons";
import {
  classes,
  dragSortableRow,
  moveSortableRow,
  nextSortablePlace,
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
    /** Called with the ids in their new order, once for each move. */
    onReorder?: (ids: string[]) => void;
  };

const ROOT = rootPart("SortableList");

/**
 * A list whose rows a person puts in order: by dragging one by its handle, or with the buttons
 * at its end, which are what the keyboard and a screen reader use. A disabled row keeps its place.
 */
export function SortableList(props: SortableListProps) {
  const labels = useLabels();
  return (
    <ul
      {...rootAttributes(props)}
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      {/* By id: an app may give new objects for the same rows, which then keep their elements. */}
      <For each={props.items} keyed={(item) => item.id}>
        {(item, index) => {
          const still = () => Boolean(props.disabled || item().disabled);
          const stuck = (delta: -1 | 1) =>
            still() || nextSortablePlace(props.items, index(), delta) === undefined;
          const move = (event: { currentTarget: HTMLElement }, delta: -1 | 1) =>
            moveSortableRow(event.currentTarget, props.items, index(), delta, props.onReorder);
          return (
            <li
              class={SORTABLE_LIST_PARTS.item}
              data-value={item().id}
              data-disabled={still() ? "true" : undefined}
            >
              <span
                aria-hidden="true"
                class={SORTABLE_LIST_PARTS.handle}
                onPointerDown={(event) => {
                  if (!still()) dragSortableRow(event, props.items, props.onReorder);
                }}
              >
                <Icon icon={gripVertical} size="sm" />
              </span>
              <div class={SORTABLE_LIST_PARTS.text}>
                <span class={SORTABLE_LIST_PARTS.label}>{item().label}</span>
                <Show when={item().description}>
                  {(description) => (
                    <span class={SORTABLE_LIST_PARTS.description}>{description()}</span>
                  )}
                </Show>
              </div>
              <div class={SORTABLE_LIST_PARTS.actions}>
                <button
                  type="button"
                  class={classes(SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveUp)}
                  aria-label={`${props.moveUpLabel ?? labels().moveUp} ${item().label}`}
                  disabled={stuck(-1)}
                  onClick={(event) => move(event, -1)}
                >
                  <Icon icon={arrowUp} size="sm" />
                </button>
                <button
                  type="button"
                  class={classes(SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveDown)}
                  aria-label={`${props.moveDownLabel ?? labels().moveDown} ${item().label}`}
                  disabled={stuck(1)}
                  onClick={(event) => move(event, 1)}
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
