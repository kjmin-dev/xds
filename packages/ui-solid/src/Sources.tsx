import {
  SOURCES_PARTS,
  type SourcesBaseProps,
  type SourceItem,
  classes,
  hasSourcePreview,
  rootPart,
  sourceDomain,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { HoverCard } from "./HoverCard.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withTrigger } from "./trigger.ts";

export type { SourceItem, SourcesVariant } from "@acme/ui-core";

export type SourcesProps = SourcesBaseProps &
  RootProps & {
    onSelect?: (id: string) => void;
  };

const ROOT = rootPart("Sources");

/**
 * Inline citation pills, or a list of cited references. A pointer or the keyboard's focus on an
 * inline citation shows its source beside it; a press chooses the source.
 */
export function Sources(props: SourcesProps) {
  const defaults = useDefaults("Sources");
  const labels = useLabels();
  const variant = () => props.variant ?? defaults().variant ?? "inline";
  const resolvedLabel = () => props.label || labels().sources;

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={resolvedLabel()}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-variant={variant()}
    >
      <div class={SOURCES_PARTS.header}>
        <span class={SOURCES_PARTS.label}>{resolvedLabel()}</span>
        <span class={SOURCES_PARTS.count}>{props.items.length}</span>
      </div>
      <ol class={SOURCES_PARTS.list}>
        <For each={props.items}>
          {(item, index) => {
            const citation = () => (
              <Citation
                item={item}
                index={index()}
                snippet={variant() === "list"}
                onPress={() => props.onSelect?.(item.id)}
              />
            );
            return (
              <li class={SOURCES_PARTS.item}>
                <Show when={variant() === "inline" && hasSourcePreview(item)} fallback={citation()}>
                  <HoverCard trigger={citation()} class={SOURCES_PARTS.preview}>
                    <SourceText item={item} snippet />
                  </HoverCard>
                </Show>
              </li>
            );
          }}
        </For>
      </ol>
    </div>
  );
}

/** The control of a source, which the HoverCard around it opens from. */
function Citation(props: {
  item: SourceItem;
  index: number;
  snippet: boolean;
  onPress: () => void;
}) {
  const attributes = withTrigger(() => ({
    class: SOURCES_PARTS.button,
    onClick: () => props.onPress(),
  }));
  return (
    <button {...attributes} type="button">
      <span class={SOURCES_PARTS.index}>{props.index + 1}</span>
      <span class={SOURCES_PARTS.content}>
        <SourceText item={props.item} snippet={props.snippet} />
      </span>
    </button>
  );
}

function SourceText(props: { item: SourceItem; snippet: boolean }) {
  return (
    <>
      <span class={SOURCES_PARTS.title}>{props.item.title}</span>
      <Show when={sourceDomain(props.item)}>
        {(domain) => <span class={SOURCES_PARTS.domain}>{domain()}</span>}
      </Show>
      <Show when={props.snippet && props.item.snippet}>
        {(snippet) => <span class={SOURCES_PARTS.snippet}>{snippet()}</span>}
      </Show>
    </>
  );
}
