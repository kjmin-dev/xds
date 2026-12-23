import type { Theme } from "./theme.ts";

/**
 * What a row of a MenuList is, where that settles its height: `line` for a label on one line,
 * with or without an icon, and `separator` for the line between two groups.
 */
export type MenuRowKind = "line" | "separator";

/** Where the rows of a list lie, before any of them is drawn. */
export type MenuRowOffsets = {
  /** The top of each row, and after the last row its bottom: the height of them all. */
  offsets: readonly number[];
  /** Whether every row lies exactly there. Otherwise the offsets are only an estimate. */
  exact: boolean;
};

/**
 * Where rows of these kinds lie, from the tokens `Menu.tsx` draws them with. A row without a
 * kind, such as one whose description wraps as the width lets it, counts as a line and leaves
 * the whole an estimate. So does a text size that makes a line taller than a list row: Android
 * enlarges large text less than small, and both platforms round the text's height themselves.
 */
export function menuRowOffsets(
  kinds: readonly (MenuRowKind | undefined)[],
  { border, size, space, typography }: Pick<Theme, "border" | "size" | "space" | "typography">,
  fontScale: number,
): MenuRowOffsets {
  const { iconMd, listRow } = size.touch;
  const separator = border.width.thin + 2 * space[1];
  const padding = 2 * space[2];
  const text = padding + typography.body.lineHeight * fontScale;
  const line = Math.max(listRow, text);
  const offsets = [0];
  let end = 0;
  for (const kind of kinds) {
    end += kind === "separator" ? separator : line;
    offsets.push(end);
  }
  const lineIsExact =
    (fontScale === 1 || text <= listRow) &&
    // A theme whose icons are taller than its rows makes a row with an icon the taller one.
    padding + iconMd <= line;
  return {
    offsets,
    exact: kinds.every((kind) => kind === "separator" || (kind === "line" && lineIsExact)),
  };
}
