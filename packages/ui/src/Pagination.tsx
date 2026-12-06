import {
  clampPage,
  classes,
  isControlled,
  PAGINATION_PARTS,
  PAGINATION_STEPS,
  type PaginationBaseProps,
  paginationEntries,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type PaginationProps = PaginationBaseProps &
  RootProps & {
    /** Called with the page to show, from 1. */
    onChange?: (value: number) => void;
  };

/**
 * Moves through a list split into pages: a step back, the first and the last pages, the page
 * shown with an ellipsis for those left out, and a step on. A navigation landmark; the page
 * shown is marked as the current page. Without `value` it keeps its own, from `defaultValue`.
 */
export function Pagination(props: PaginationProps) {
  const { count, onChange, label, previousLabel, nextLabel, className, style } = props;
  const labels = useLabels();
  const [value, setValue] = useControllable<number | undefined>(
    isControlled(props, "value"),
    props.value,
    props.defaultValue ?? 1,
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const page = clampPage(value ?? 1, count);
  const last = Math.max(1, Math.floor(count));
  const go = (next: number) => {
    if (next !== page && next >= 1 && next <= last) setValue(next);
  };
  return (
    <nav
      {...rootAttributes(props)}
      aria-label={label ?? labels.pagination}
      className={classes(rootPart("Pagination"), className)}
      style={style}
    >
      <ul className={PAGINATION_PARTS.list}>
        <li>
          <button
            type="button"
            className={PAGINATION_PARTS.step}
            aria-label={previousLabel ?? labels.previousPage}
            aria-disabled={page <= 1 ? true : undefined}
            onClick={() => go(page - 1)}
          >
            <Icon icon={PAGINATION_STEPS.previous} size={PAGINATION_STEPS.size} />
          </button>
        </li>
        {paginationEntries(page, count).map((entry, index) => (
          // A gap is known by where it is; a page by its number.
          <li key={entry === "gap" ? `gap-${index}` : entry}>
            {entry === "gap" ? (
              <span className={PAGINATION_PARTS.gap} aria-hidden="true">
                …
              </span>
            ) : (
              <button
                type="button"
                className={PAGINATION_PARTS.page}
                aria-current={entry === page ? "page" : undefined}
                onClick={() => go(entry)}
              >
                {entry}
              </button>
            )}
          </li>
        ))}
        <li>
          <button
            type="button"
            className={PAGINATION_PARTS.step}
            aria-label={nextLabel ?? labels.nextPage}
            aria-disabled={page >= last ? true : undefined}
            onClick={() => go(page + 1)}
          >
            <Icon icon={PAGINATION_STEPS.next} size={PAGINATION_STEPS.size} />
          </button>
        </li>
      </ul>
    </nav>
  );
}
