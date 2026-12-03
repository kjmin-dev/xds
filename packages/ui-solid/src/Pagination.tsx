import {
  clampPage,
  classes,
  isControlled,
  PAGINATION_PARTS,
  PAGINATION_STEPS,
  type PaginationBaseProps,
  paginationEntries,
  rootPart,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { createControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type PaginationProps = PaginationBaseProps &
  RootProps & {
    /** Called with the page to show, from 1. */
    onChange?: (value: number) => void;
  };

const ROOT = rootPart("Pagination");

/**
 * Moves through a list split into pages: a step back, the first and the last pages, the page
 * shown with an ellipsis for those left out, and a step on. A navigation landmark; the page
 * shown is marked as the current page. Without `value` it keeps its own, from `defaultValue`.
 */
export function Pagination(props: PaginationProps) {
  const labels = useLabels();
  const value = createControllable<number | undefined>({
    controlled: () => isControlled(props, "value"),
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? 1,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  const page = () => clampPage(value.value() ?? 1, props.count);
  const last = () => Math.max(1, Math.floor(props.count));
  const go = (next: number) => {
    if (next !== page() && next >= 1 && next <= last()) value.set(next);
  };
  return (
    <nav
      {...rootAttributes(props)}
      aria-label={props.label ?? labels().pagination}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <ul class={PAGINATION_PARTS.list}>
        <li>
          <button
            type="button"
            class={PAGINATION_PARTS.step}
            aria-label={props.previousLabel ?? labels().previousPage}
            aria-disabled={page() <= 1 ? "true" : undefined}
            onClick={() => go(page() - 1)}
          >
            <Icon name={PAGINATION_STEPS.previous} size={PAGINATION_STEPS.size} />
          </button>
        </li>
        {/* By place: the two gaps are equal, and a page moves from place to place. */}
        <For each={paginationEntries(page(), props.count)} keyed={false}>
          {(entry) => (
            <li>
              <Show
                when={entry() !== "gap" && (entry() as number)}
                fallback={
                  <span class={PAGINATION_PARTS.gap} aria-hidden="true">
                    …
                  </span>
                }
              >
                {(number) => (
                  <button
                    type="button"
                    class={PAGINATION_PARTS.page}
                    aria-current={number() === page() ? "page" : undefined}
                    onClick={() => go(number())}
                  >
                    {number()}
                  </button>
                )}
              </Show>
            </li>
          )}
        </For>
        <li>
          <button
            type="button"
            class={PAGINATION_PARTS.step}
            aria-label={props.nextLabel ?? labels().nextPage}
            aria-disabled={page() >= last() ? "true" : undefined}
            onClick={() => go(page() + 1)}
          >
            <Icon name={PAGINATION_STEPS.next} size={PAGINATION_STEPS.size} />
          </button>
        </li>
      </ul>
    </nav>
  );
}
