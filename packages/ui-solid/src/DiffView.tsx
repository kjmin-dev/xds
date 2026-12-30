import {
  DIFF_VIEW_PARTS,
  type DiffViewBaseProps,
  classes,
  diffLinePrefix,
  diffLineType,
  diffStats,
  keepScrollInReach,
  rootPart,
  splitDiffRows,
} from "@acme/ui-core";
import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { DiffLine, DiffLineType, DiffSplitRow, DiffViewLayout } from "@acme/ui-core";

export type DiffViewProps = DiffViewBaseProps & RootProps;

const ROOT = rootPart("DiffView");

export function DiffView(props: DiffViewProps) {
  const defaults = useDefaults("DiffView");
  const layout = () => props.layout ?? defaults().layout ?? "unified";
  const showLineNumbers = () => props.showLineNumbers ?? true;
  const stats = createMemo(() => diffStats(props.lines));
  const splitRows = createMemo(() => (layout() === "split" ? splitDiffRows(props.lines) : []));
  const [body, setBody] = createSignal<HTMLDivElement>();
  createEffect(body, (element) =>
    element ? keepScrollInReach(element, element.parentElement) : undefined,
  );

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-layout={layout()}
    >
      <Show when={props.filename || stats().added > 0 || stats().removed > 0}>
        <div class={DIFF_VIEW_PARTS.header}>
          <span class={DIFF_VIEW_PARTS.filename}>{props.filename ?? props.label}</span>
          <span class={DIFF_VIEW_PARTS.stats}>
            <span class={DIFF_VIEW_PARTS.addedStat}>+{stats().added}</span>
            <span class={DIFF_VIEW_PARTS.removedStat}>-{stats().removed}</span>
          </span>
        </div>
      </Show>
      <div ref={setBody} class={DIFF_VIEW_PARTS.body}>
        <Show
          when={layout() === "unified"}
          fallback={
            <For each={splitRows()}>
              {(row) => (
                <div class={DIFF_VIEW_PARTS.splitRow}>
                  <div class={DIFF_VIEW_PARTS.splitCell} data-type={row.left?.type ?? "empty"}>
                    <Show when={showLineNumbers()}>
                      <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                        {row.left?.oldLine ?? ""}
                      </span>
                    </Show>
                    <span class={DIFF_VIEW_PARTS.prefix}>
                      {row.left ? diffLinePrefix(row.left.type) : " "}
                    </span>
                    <span class={DIFF_VIEW_PARTS.content}>{row.left?.content ?? ""}</span>
                  </div>
                  <div class={DIFF_VIEW_PARTS.splitCell} data-type={row.right?.type ?? "empty"}>
                    <Show when={showLineNumbers()}>
                      <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                        {row.right?.newLine ?? ""}
                      </span>
                    </Show>
                    <span class={DIFF_VIEW_PARTS.prefix}>
                      {row.right ? diffLinePrefix(row.right.type) : " "}
                    </span>
                    <span class={DIFF_VIEW_PARTS.content}>{row.right?.content ?? ""}</span>
                  </div>
                </div>
              )}
            </For>
          }
        >
          <For each={props.lines}>
            {(line) => (
              <div class={DIFF_VIEW_PARTS.line} data-type={diffLineType(line.type)}>
                <Show when={showLineNumbers()}>
                  <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                    {line.oldLine ?? ""}
                  </span>
                  <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                    {line.newLine ?? ""}
                  </span>
                </Show>
                <span class={DIFF_VIEW_PARTS.prefix}>{diffLinePrefix(line.type)}</span>
                <span class={DIFF_VIEW_PARTS.content}>{line.content}</span>
              </div>
            )}
          </For>
        </Show>
      </div>
    </div>
  );
}
