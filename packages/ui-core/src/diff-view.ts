export type DiffViewLayout = "unified" | "split";

export type DiffLineType = "context" | "added" | "removed";

export type DiffLine = {
  type: DiffLineType;
  content: string;
  /** The line's number before the change, and after it. */
  oldLine?: number;
  newLine?: number;
};

export type DiffSplitRow = {
  left?: DiffLine;
  right?: DiffLine;
};

export type DiffViewBaseProps = {
  label: string;
  lines: readonly DiffLine[];
  filename?: string;
  layout?: DiffViewLayout;
  showLineNumbers?: boolean;
};

export const DIFF_VIEW_PARTS = {
  root: "acme-diff-view",
  header: "acme-diff-view__header",
  filename: "acme-diff-view__filename",
  stats: "acme-diff-view__stats",
  addedStat: "acme-diff-view__stat--added",
  removedStat: "acme-diff-view__stat--removed",
  body: "acme-diff-view__body",
  line: "acme-diff-view__line",
  gutter: "acme-diff-view__gutter",
  prefix: "acme-diff-view__prefix",
  content: "acme-diff-view__content",
  splitRow: "acme-diff-view__split-row",
  splitCell: "acme-diff-view__split-cell",
} as const;

/**
 * What a line is drawn as. Its type may come from data that nothing checked, such as an agent's: a
 * line of any other type is one that did not change.
 */
export function diffLineType(type: string | undefined): DiffLineType {
  return type === "added" || type === "removed" ? type : "context";
}

export function diffLinePrefix(type: DiffLineType): string {
  if (type === "added") return "+";
  if (type === "removed") return "-";
  return " ";
}

export function diffStats(lines: readonly DiffLine[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const line of lines) {
    if (line.type === "added") added += 1;
    else if (line.type === "removed") removed += 1;
  }
  return { added, removed };
}

/** Pairs consecutive removals and additions side-by-side for split layout. */
export function splitDiffRows(lines: readonly DiffLine[]): DiffSplitRow[] {
  const rows: DiffSplitRow[] = [];
  let removed: DiffLine[] = [];
  let added: DiffLine[] = [];
  const pair = () => {
    const count = Math.max(removed.length, added.length);
    for (let j = 0; j < count; j += 1) rows.push({ left: removed[j], right: added[j] });
    removed = [];
    added = [];
  };
  for (const line of lines) {
    const type = diffLineType(line.type);
    if (type === "added") {
      added.push(line);
      continue;
    }
    // Additions go beside the removals before them, and not beside those after them.
    if (type === "context" || added.length > 0) pair();
    if (type === "removed") removed.push(line);
    else {
      const same = line.type === type ? line : { ...line, type };
      rows.push({ left: same, right: same });
    }
  }
  pair();
  return rows;
}
