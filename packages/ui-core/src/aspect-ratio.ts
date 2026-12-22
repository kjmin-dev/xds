export type AspectRatioValue = "1:1" | "4:3" | "16:9" | "21:9" | "3:4";

export type AspectRatioBaseProps = {
  ratio?: AspectRatioValue;
};

export const ASPECT_RATIO_PARTS = {
  root: "acme-aspect-ratio",
  content: "acme-aspect-ratio__content",
} as const;
