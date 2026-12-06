export type StepsLayout = "horizontal" | "vertical";
export type StepItem = {
  value: string;
  label: string;
  description?: string;
  completed?: boolean;
  disabled?: boolean;
  error?: string;
};
export type StepsBaseProps = {
  label: string;
  steps: readonly StepItem[];
  /** Null means no active step, including a completed flow. */
  value: string | null;
  layout?: StepsLayout;
  completedLabel?: string;
};

/** Validates that step values are unique and `value` names a step or is null. */
export function validateSteps(props: StepsBaseProps): void {
  const values = props.steps.map((item) => item.value);
  if (new Set(values).size !== values.length) {
    throw new RangeError("Steps values must be unique");
  }
  if (props.value !== null && !values.includes(props.value)) {
    throw new RangeError("Steps value must name an item or be null");
  }
}

/** Connects an interactive step trigger to whichever status, description, or error notes exist. */
export function stepDescribedBy(id: string, index: number, item: StepItem): string | undefined {
  const ids = [
    item.completed ? `${id}-${index}-status` : undefined,
    item.description ? `${id}-${index}-description` : undefined,
    item.error !== undefined ? `${id}-${index}-error` : undefined,
  ].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}
