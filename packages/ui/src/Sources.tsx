import {
  SOURCES_PARTS,
  type SourcesBaseProps,
  type SourceItem,
  classes,
  hasSourcePreview,
  rootAttributes,
  rootPart,
  sourceDomain,
} from "@acme/ui-core";
import { useDefaults } from "./Defaults.tsx";
import { HoverCard } from "./HoverCard.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
import { useTrigger } from "./trigger.ts";

export type { SourceItem, SourcesVariant } from "@acme/ui-core";

export type SourcesProps = SourcesBaseProps &
  RootProps & {
    onSelect?: (id: string) => void;
  };

/**
 * Inline citation pills, or a list of cited references. A pointer or the keyboard's focus on an
 * inline citation shows its source beside it; a press chooses the source.
 */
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
          const citation = (
            <Citation
              item={item}
              index={index}
              snippet={variant === "list"}
              onPress={() => onSelect?.(item.id)}
            />
          );
          return (
            <li key={item.id} className={SOURCES_PARTS.item}>
              {variant === "inline" && hasSourcePreview(item) ? (
                <HoverCard trigger={citation} className={SOURCES_PARTS.preview}>
                  <SourceText item={item} snippet />
                </HoverCard>
              ) : (
                citation
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The control of a source, which the HoverCard around it opens from. */
function Citation({
  item,
  index,
  snippet,
  onPress,
}: {
  item: SourceItem;
  index: number;
  snippet: boolean;
  onPress: () => void;
}) {
  const attributes = useTrigger({ className: SOURCES_PARTS.button, onClick: onPress });
  return (
    <button {...attributes} type="button">
      <span className={SOURCES_PARTS.index}>{index + 1}</span>
      <span className={SOURCES_PARTS.content}>
        <SourceText item={item} snippet={snippet} />
      </span>
    </button>
  );
}

function SourceText({ item, snippet }: { item: SourceItem; snippet: boolean }) {
  const domain = sourceDomain(item);
  return (
    <>
      <span className={SOURCES_PARTS.title}>{item.title}</span>
      {domain && <span className={SOURCES_PARTS.domain}>{domain}</span>}
      {snippet && item.snippet && <span className={SOURCES_PARTS.snippet}>{item.snippet}</span>}
    </>
  );
}
