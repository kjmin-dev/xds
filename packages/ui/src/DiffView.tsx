import {
  DIFF_VIEW_PARTS,
  type DiffViewBaseProps,
  classes,
  diffLinePrefix,
  diffLineType,
  diffStats,
  keepScrollInReach,
  rootAttributes,
  rootPart,
  splitDiffRows,
} from "@acme/ui-core";
import { useLayoutEffect, useRef } from "react";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { DiffLine, DiffLineType, DiffSplitRow, DiffViewLayout } from "@acme/ui-core";

export type DiffViewProps = DiffViewBaseProps & RootProps;

/** Displays code or text additions and removals in a unified or split diff layout. */
export function DiffView(props: DiffViewProps) {
  const defaults = useDefaults("DiffView");
  const { label, lines, filename, showLineNumbers = true, className, style } = props;
  const layout = props.layout ?? defaults.layout ?? "unified";
  const stats = diffStats(lines);
  const splitRows = layout === "split" ? splitDiffRows(lines) : [];
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(
    () => (body.current ? keepScrollInReach(body.current, body.current.parentElement) : undefined),
    [],
  );

  return (
    <div
      {...rootAttributes(props)}
      role="region"
      aria-label={label}
      className={classes(rootPart("DiffView"), className)}
      style={style}
      data-layout={layout}
    >
      {(filename || stats.added > 0 || stats.removed > 0) && (
        <div className={DIFF_VIEW_PARTS.header}>
          <span className={DIFF_VIEW_PARTS.filename}>{filename ?? label}</span>
          <span className={DIFF_VIEW_PARTS.stats}>
            <span className={DIFF_VIEW_PARTS.addedStat}>+{stats.added}</span>
            <span className={DIFF_VIEW_PARTS.removedStat}>-{stats.removed}</span>
          </span>
        </div>
      )}
      <div ref={body} className={DIFF_VIEW_PARTS.body}>
        {layout === "unified"
          ? lines.map((line, index) => (
              <div key={index} className={DIFF_VIEW_PARTS.line} data-type={diffLineType(line.type)}>
                {showLineNumbers && (
                  <>
                    <span className={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                      {line.oldLine ?? ""}
                    </span>
                    <span className={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                      {line.newLine ?? ""}
                    </span>
                  </>
                )}
                <span className={DIFF_VIEW_PARTS.prefix}>{diffLinePrefix(line.type)}</span>
                <span className={DIFF_VIEW_PARTS.content}>{line.content}</span>
              </div>
            ))
          : splitRows.map((row, index) => (
              <div key={index} className={DIFF_VIEW_PARTS.splitRow}>
                <div className={DIFF_VIEW_PARTS.splitCell} data-type={row.left?.type ?? "empty"}>
                  {showLineNumbers && (
                    <span className={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                      {row.left?.oldLine ?? ""}
                    </span>
                  )}
                  <span className={DIFF_VIEW_PARTS.prefix}>
                    {row.left ? diffLinePrefix(row.left.type) : " "}
                  </span>
                  <span className={DIFF_VIEW_PARTS.content}>{row.left?.content ?? ""}</span>
                </div>
                <div className={DIFF_VIEW_PARTS.splitCell} data-type={row.right?.type ?? "empty"}>
                  {showLineNumbers && (
                    <span className={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                      {row.right?.newLine ?? ""}
                    </span>
                  )}
                  <span className={DIFF_VIEW_PARTS.prefix}>
                    {row.right ? diffLinePrefix(row.right.type) : " "}
                  </span>
                  <span className={DIFF_VIEW_PARTS.content}>{row.right?.content ?? ""}</span>
                </div>
              </div>
            ))}
      </div>
    </div>
  );
}
