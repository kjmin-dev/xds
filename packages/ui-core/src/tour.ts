export type TourStep = {
  id: string;
  title: string;
  description: string;
};

export type TourBaseProps = {
  open: boolean;
  steps: readonly TourStep[];
  currentStep?: number;
  skipLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
  finishLabel?: string;
};

export const TOUR_PARTS = {
  root: "acme-tour",
  header: "acme-tour__header",
  title: "acme-tour__title",
  counter: "acme-tour__counter",
  description: "acme-tour__description",
  footer: "acme-tour__footer",
  skip: "acme-tour__skip",
  nav: "acme-tour__nav",
  previous: "acme-tour__previous",
  next: "acme-tour__next",
  finish: "acme-tour__finish",
} as const;

export function clampTourStep(step: number | undefined, total: number): number {
  if (total <= 0) return 0;
  const n = step ?? 0;
  return Math.max(0, Math.min(Math.trunc(n), total - 1));
}
