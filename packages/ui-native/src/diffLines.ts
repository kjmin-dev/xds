// What a DiffView makes of its lines, by the same rules as the web's.

export type DiffLineType = "context" | "added" | "removed";

export type DiffLine = {
  type: DiffLineType;
  content: string;
  oldLine?: number;
  newLine?: number;
};

export type DiffSplitRow = {
  left?: DiffLine | undefined;
  right?: DiffLine | undefined;
};

/**
 * What a line is drawn as. Its type may come from data that nothing checked, such as an agent's: a
 * line of any other type is one that did not change.
 */
export function diffLineType(type: string | undefined): DiffLineType {
  return type === "added" || type === "removed" ? type : "context";
}

/** Pairs removals with the additions after them, side by side, for the split layout. */
export function splitDiffRows(lines: readonly DiffLine[]): DiffSplitRow[] {
  const rows: DiffSplitRow[] = [];
  let removed: DiffLine[] = [];
  let added: DiffLine[] = [];
  const pair = () => {
    const count = Math.max(removed.length, added.length);
    for (let i = 0; i < count; i++) rows.push({ left: removed[i], right: added[i] });
    removed = [];
    added = [];
  };
  for (const line of lines) {
    const type = diffLineType(line.type);
    // Additions go beside the removals before them, and not beside those after them.
    if (type === "context" || (type === "removed" && added.length > 0)) pair();
    if (type === "added") added.push(line);
    else if (type === "removed") removed.push(line);
    else rows.push({ left: line, right: line });
  }
  pair();
  return rows;
}
