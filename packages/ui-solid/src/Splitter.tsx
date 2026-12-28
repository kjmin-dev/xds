import { classes, splitterOptions, type SplitterBaseProps } from "@acme/ui-core";
import { normalizeProps, useMachine } from "@zag-js/solid";
import * as splitter from "@zag-js/splitter";
import { createMemo, createUniqueId, type Element, For, Show } from "solid-js";
import { createDirection } from "./direction.ts";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withStyle } from "./zag-style.ts";
export type { SplitterPanel } from "@acme/ui-core";
export type SplitterProps = SplitterBaseProps<Element> &
  RootProps & { onSizesChange?: (sizes: number[]) => void };
export function Splitter(props: SplitterProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const { direction, directionRef } = createDirection();
  const service = useMachine(splitter.machine, () => ({
    id,
    ...splitterOptions(props),
    dir: direction(),
    onResize: (d: splitter.ResizeDetails) => props.onSizesChange?.(d.size),
  }));
  const api = createMemo(() => splitter.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  return (
    <div
      {...root}
      ref={directionRef}
      role="group"
      aria-label={props.label}
      class={classes("acme-splitter", props.class)}
    >
      <For each={props.panels}>
        {(panel, i) => (
          <>
            <div
              {...api().getPanelProps({ id: encodeURIComponent(panel.id) })}
              class="acme-splitter__panel"
            >
              {panel.children}
            </div>
            <Show when={props.panels[i() + 1]}>
              {(after) => (
                <div
                  {...api().getResizeTriggerProps({
                    id: `${encodeURIComponent(panel.id)}:${encodeURIComponent(after().id)}`,
                  })}
                  aria-label={labels().resizePane}
                  class="acme-splitter__handle"
                />
              )}
            </Show>
          </>
        )}
      </For>
    </div>
  );
}
