import { classes, rootPart, TIMELINE_PARTS, type TimelineBaseProps } from "@acme/ui-core";
import { For, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { TimelineItem, TimelineTone } from "@acme/ui-core";

export type TimelineProps = TimelineBaseProps & RootProps;

const ROOT = rootPart("Timeline");

/** Displays a chronological vertical list of events with status markers and connecting rails. */
export function Timeline(props: TimelineProps) {
  return (
    <ol
      {...rootAttributes(props)}
      class={classes(ROOT, TIMELINE_PARTS.root, props.class)}
      style={props.style}
    >
      <For each={props.items}>
        {(item) => {
          const tone = () => item.tone ?? "neutral";
          return (
            <li class={TIMELINE_PARTS.item}>
              <div class={TIMELINE_PARTS.rail} aria-hidden="true">
                <span class={`${TIMELINE_PARTS.dot} ${TIMELINE_PARTS.dot}--${tone()}`} />
                <span class={TIMELINE_PARTS.line} />
              </div>
              <div class={TIMELINE_PARTS.content}>
                <div class={TIMELINE_PARTS.header}>
                  <span class={TIMELINE_PARTS.title}>{item.title}</span>
                  <Show when={item.timestamp}>
                    <span class={TIMELINE_PARTS.timestamp}>{item.timestamp}</span>
                  </Show>
                </div>
                <Show when={item.description}>
                  <p class={TIMELINE_PARTS.description}>{item.description}</p>
                </Show>
              </div>
            </li>
          );
        }}
      </For>
    </ol>
  );
}
