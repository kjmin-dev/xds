export type ScrollOrientation = "vertical" | "horizontal" | "both";

export type ScrollAreaBaseProps = {
  label: string;
  orientation?: ScrollOrientation;
  fadeEdges?: boolean;
  maxHeight?: number;
};

export const SCROLL_AREA_PARTS = {
  root: "acme-scroll-area",
  viewport: "acme-scroll-area__viewport",
} as const;
