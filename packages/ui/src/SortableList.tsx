import { arrowDown, arrowUp } from "@acme/tokens/icons";
import {
  classes,
  reorderSortableIds,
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
    onReorder?: (ids: string[]) => void;
  };

/** Reorderable list providing accessible move-up and move-down controls. */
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

  const resolvedUp = moveUpLabel ?? labels.moveUp;
  const resolvedDown = moveDownLabel ?? labels.moveDown;

  return (
    <ul
      {...rootAttributes(props)}
      aria-label={label}
      className={classes(rootPart("SortableList"), className)}
      style={style}
    >
      {items.map((item, index) => {
        const itemDisabled = disabled || Boolean(item.disabled);
        return (
          <li
            key={item.id}
            className={SORTABLE_LIST_PARTS.item}
            data-disabled={itemDisabled ? "true" : undefined}
          >
            <div className={SORTABLE_LIST_PARTS.text}>
              <span className={SORTABLE_LIST_PARTS.label}>{item.label}</span>
              {item.description && (
                <span className={SORTABLE_LIST_PARTS.description}>{item.description}</span>
              )}
            </div>
            <div className={SORTABLE_LIST_PARTS.actions}>
              <button
                type="button"
                className={SORTABLE_LIST_PARTS.moveButton}
                aria-label={`${resolvedUp} ${item.label}`}
                disabled={itemDisabled || index === 0}
                onClick={() => onReorder?.(reorderSortableIds(items, index, index - 1))}
              >
                <Icon icon={arrowUp} size="sm" />
              </button>
              <button
                type="button"
                className={SORTABLE_LIST_PARTS.moveButton}
                aria-label={`${resolvedDown} ${item.label}`}
                disabled={itemDisabled || index === items.length - 1}
                onClick={() => onReorder?.(reorderSortableIds(items, index, index + 1))}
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
