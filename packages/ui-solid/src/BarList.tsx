import {
  BAR_LIST_PARTS,
  type BarListBaseProps,
  barListRows,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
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
  const tone = () => props.tone ?? defaults()?.tone ?? "accent";
  const size = () => props.size ?? defaults()?.size ?? "md";
  const showValues = () => props.showValues ?? true;
  const rows = () => barListRows(props.items, props.max, props.sort ?? false);

  return (
    <ul
      {...rootAttributes(props)}
      aria-label={props.label}
      data-tone={tone()}
      data-size={size()}
      class={classes(rootPart("BarList"), props.class)}
      style={props.style}
    >
      <For each={rows()}>
        {(row) => (
          <li class={BAR_LIST_PARTS.row}>
            <Show
              when={props.onSelect}
              fallback={
                <>
                  <span
                    class={BAR_LIST_PARTS.bar}
                    style={{ width: `${row.percent}%` }}
                    aria-hidden="true"
                  />
                  <span class={BAR_LIST_PARTS.content}>
                    <span class={BAR_LIST_PARTS.label}>{row.item.label}</span>
                    <Show when={showValues()}>
                      <span class={BAR_LIST_PARTS.value}>{row.displayValue}</span>
                    </Show>
                  </span>
                </>
              }
            >
              <button
                type="button"
                class={BAR_LIST_PARTS.button}
                aria-label={
                  showValues() ? `${row.item.label}: ${row.displayValue}` : row.item.label
                }
                onClick={() => props.onSelect?.(row.item.id)}
              >
                <span
                  class={BAR_LIST_PARTS.bar}
                  style={{ width: `${row.percent}%` }}
                  aria-hidden="true"
                />
                <span class={BAR_LIST_PARTS.content}>
                  <span class={BAR_LIST_PARTS.label}>{row.item.label}</span>
                  <Show when={showValues()}>
                    <span class={BAR_LIST_PARTS.value}>{row.displayValue}</span>
                  </Show>
                </span>
              </button>
            </Show>
          </li>
        )}
      </For>
    </ul>
  );
}
