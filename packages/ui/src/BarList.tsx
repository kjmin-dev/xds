import {
  BAR_LIST_PARTS,
  type BarListBaseProps,
  barListRows,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { BarListItem, BarListRow, BarListSize, BarListTone } from "@acme/ui-core";

export type BarListProps = BarListBaseProps &
  RootProps & {
    /** Called with the item's `id` when a row is pressed. */
    onSelect?: (id: string) => void;
  };

/** Horizontal proportional ranking bars pairing each item label with a relative bar width and value. */
export function BarList(props: BarListProps) {
  const defaults = useDefaults("BarList");
  const { label, items, max, showValues = true, sort = false, onSelect, className, style } = props;
  const tone = props.tone ?? defaults?.tone ?? "accent";
  const size = props.size ?? defaults?.size ?? "md";
  const rows = barListRows(items, max, sort);

  return (
    <ul
      {...rootAttributes(props)}
      aria-label={label}
      data-tone={tone}
      data-size={size}
      className={classes(rootPart("BarList"), className)}
      style={style}
    >
      {rows.map(({ item, percent, displayValue }) => {
        const inner = (
          <>
            <span
              className={BAR_LIST_PARTS.bar}
              style={{ width: `${percent}%` }}
              aria-hidden="true"
            />
            <span className={BAR_LIST_PARTS.content}>
              <span className={BAR_LIST_PARTS.label}>{item.label}</span>
              {showValues && <span className={BAR_LIST_PARTS.value}>{displayValue}</span>}
            </span>
          </>
        );
        return (
          <li key={item.id} className={BAR_LIST_PARTS.row}>
            {onSelect ? (
              <button
                type="button"
                className={BAR_LIST_PARTS.button}
                onClick={() => onSelect(item.id)}
              >
                {inner}
              </button>
            ) : (
              inner
            )}
          </li>
        );
      })}
    </ul>
  );
}
