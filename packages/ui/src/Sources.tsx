import {
  SOURCES_PARTS,
  type SourcesBaseProps,
  classes,
  rootAttributes,
  rootPart,
  sourceDomain,
} from "@acme/ui-core";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { SourceItem, SourcesVariant } from "@acme/ui-core";

export type SourcesProps = SourcesBaseProps &
  RootProps & {
    onSelect?: (id: string) => void;
  };

/** Inline citation pills or an expandable list of cited references. */
export function Sources(props: SourcesProps) {
  const defaults = useDefaults("Sources");
  const labels = useLabels();
  const { label, items, onSelect, className, style } = props;
  const variant = props.variant ?? defaults.variant ?? "inline";
  const resolvedLabel = label || labels.sources;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={resolvedLabel}
      className={classes(rootPart("Sources"), className)}
      style={style}
      data-variant={variant}
    >
      <div className={SOURCES_PARTS.header}>
        <span className={SOURCES_PARTS.label}>{resolvedLabel}</span>
        <span className={SOURCES_PARTS.count}>{items.length}</span>
      </div>
      <ol className={SOURCES_PARTS.list}>
        {items.map((item, index) => {
          const domain = sourceDomain(item);
          return (
            <li key={item.id} className={SOURCES_PARTS.item}>
              <button
                type="button"
                className={SOURCES_PARTS.button}
                onClick={() => onSelect?.(item.id)}
              >
                <span className={SOURCES_PARTS.index}>{index + 1}</span>
                <span className={SOURCES_PARTS.content}>
                  <span className={SOURCES_PARTS.title}>{item.title}</span>
                  {domain && <span className={SOURCES_PARTS.domain}>{domain}</span>}
                  {variant === "list" && item.snippet && (
                    <span className={SOURCES_PARTS.snippet}>{item.snippet}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
