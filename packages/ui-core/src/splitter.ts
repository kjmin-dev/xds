import type * as splitter from "@zag-js/splitter";
import { isControlled } from "./root.ts";

export type SplitterPanel<Node> = {
  id: string;
  minSize?: number;
  maxSize?: number;
  children: Node;
};

export type SplitterBaseProps<Node> = {
  label: string;
  orientation?: "horizontal" | "vertical";
  panels: readonly SplitterPanel<Node>[];
  sizes?: readonly number[];
  defaultSizes?: readonly number[];
};

const percent = (value: number | undefined, fallback: number) =>
  value !== undefined && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : fallback;

export function splitterOptions(
  props: SplitterBaseProps<unknown>,
  supplied: object = props,
): Omit<splitter.Props, "id"> {
  const panels = props.panels.map(({ id, minSize, maxSize }) => {
    const min = percent(minSize, 0);
    return {
      id: encodeURIComponent(id),
      minSize: min,
      maxSize: Math.max(min, percent(maxSize, 100)),
    };
  });
  // An impossible set of limits cannot cover the container. Keep all panes reachable.
  if (
    panels.reduce((sum, panel) => sum + panel.minSize, 0) > 100 ||
    panels.reduce((sum, panel) => sum + panel.maxSize, 0) < 100
  ) {
    for (const panel of panels) {
      panel.minSize = 0;
      panel.maxSize = 100;
    }
  }
  function sizes(values: readonly number[] | undefined) {
    if (panels.length === 0) return [];
    const equal = 100 / panels.length;
    const next = panels.map(({ minSize, maxSize }, index) =>
      Math.min(maxSize, Math.max(minSize, percent(values?.[index], equal))),
    );
    // Every redistribution either uses up the surplus or fills at least one pane to its limit.
    for (let pass = 0; pass <= panels.length; pass++) {
      const rest = 100 - next.reduce((sum, value) => sum + value, 0);
      if (Math.abs(rest) < 0.0001) break;
      const count = panels.filter((panel, i) =>
        rest > 0 ? (next[i] ?? equal) < panel.maxSize : (next[i] ?? equal) > panel.minSize,
      ).length;
      if (!count) break;
      for (const [i, panel] of panels.entries()) {
        next[i] = Math.min(
          panel.maxSize,
          Math.max(panel.minSize, (next[i] ?? equal) + rest / count),
        );
      }
    }
    return next;
  }
  return {
    dir: globalThis.document?.documentElement.dir === "rtl" ? "rtl" : "ltr",
    orientation: props.orientation ?? "horizontal",
    panels,
    size: isControlled(supplied, "sizes") ? sizes(props.sizes) : undefined,
    defaultSize: sizes(props.defaultSizes),
  };
}
