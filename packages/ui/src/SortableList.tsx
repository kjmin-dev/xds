import { arrowDown, arrowUp, gripVertical } from "@acme/tokens/icons";
import {
  classes,
  dragSortableRow,
  moveSortableRow,
  nextSortablePlace,
  rootAttributes,
  rootPart,
  SORTABLE_LIST_PARTS,
  type SortableListBaseProps,
} from "@acme/ui-core";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { SortableListItem } from "@acme/ui-core";

export type SortableListProps = SortableListBaseProps &
  RootProps & {
    /** Called with the ids in their new order, once for each move. */
    onReorder?: (ids: string[]) => void;
  };

/**
 * A list whose rows a person puts in order: by dragging one by its handle, or with the buttons
 * at its end, which are what the keyboard and a screen reader use. A disabled row keeps its place.
 */
export function SortableList(props: SortableListProps) {
  const labels = useLabels();
  const {
    label,
    items,
    disabled = false,
    moveUpLabel,
    moveDownLabel,
    onReorder,
    className,
    style,
  } = props;

  return (
    <ul
      {...rootAttributes(props)}
      aria-label={label}
      className={classes(rootPart("SortableList"), className)}
      style={style}
    >
      {items.map((item, index) => {
        const still = disabled || Boolean(item.disabled);
        return (
          <li
            key={item.id}
            className={SORTABLE_LIST_PARTS.item}
            data-value={item.id}
            data-disabled={still ? "true" : undefined}
          >
            <span
              aria-hidden="true"
              className={SORTABLE_LIST_PARTS.handle}
              onPointerDown={
                still ? undefined : (event) => dragSortableRow(event, items, onReorder)
              }
            >
              <Icon icon={gripVertical} size="sm" />
            </span>
            <div className={SORTABLE_LIST_PARTS.text}>
              <span className={SORTABLE_LIST_PARTS.label}>{item.label}</span>
              {item.description && (
                <span className={SORTABLE_LIST_PARTS.description}>{item.description}</span>
              )}
            </div>
            <div className={SORTABLE_LIST_PARTS.actions}>
              <button
                type="button"
                className={classes(SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveUp)}
                aria-label={`${moveUpLabel ?? labels.moveUp} ${item.label}`}
                disabled={still || nextSortablePlace(items, index, -1) === undefined}
                onClick={(event) =>
                  moveSortableRow(event.currentTarget, items, index, -1, onReorder)
                }
              >
                <Icon icon={arrowUp} size="sm" />
              </button>
              <button
                type="button"
                className={classes(SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveDown)}
                aria-label={`${moveDownLabel ?? labels.moveDown} ${item.label}`}
                disabled={still || nextSortablePlace(items, index, 1) === undefined}
                onClick={(event) =>
                  moveSortableRow(event.currentTarget, items, index, 1, onReorder)
                }
              >
                <Icon icon={arrowDown} size="sm" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
