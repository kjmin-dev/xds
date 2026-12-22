import {
  SOURCES_PARTS,
  type SourcesBaseProps,
  classes,
  rootPart,
  sourceDomain,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { SourceItem, SourcesVariant } from "@acme/ui-core";

export type SourcesProps = SourcesBaseProps &
  RootProps & {
    onSelect?: (id: string) => void;
  };

const ROOT = rootPart("Sources");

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
            const domain = () => sourceDomain(item);
            return (
              <li class={SOURCES_PARTS.item}>
                <button
                  type="button"
                  class={SOURCES_PARTS.button}
                  onClick={() => props.onSelect?.(item.id)}
                >
                  <span class={SOURCES_PARTS.index}>{index() + 1}</span>
                  <span class={SOURCES_PARTS.content}>
                    <span class={SOURCES_PARTS.title}>{item.title}</span>
                    <Show when={domain()}>
                      {(d) => <span class={SOURCES_PARTS.domain}>{d()}</span>}
                    </Show>
                    <Show when={variant() === "list" && item.snippet}>
                      {(snippet) => <span class={SOURCES_PARTS.snippet}>{snippet()}</span>}
                    </Show>
                  </span>
                </button>
              </li>
            );
          }}
        </For>
      </ol>
    </div>
  );
}
