import { COMPLETE, type Props } from "@zag-js/steps";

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

/** The app owns validation and completion; the machine only requests an eligible destination. */
export function stepsMachineProps(props: StepsBaseProps, layout: StepsLayout): Omit<Props, "id"> {
  const values = props.steps.map((item) => item.value);
  if (new Set(values).size !== values.length || values.includes(COMPLETE))
    throw new RangeError("Steps values must be unique and cannot be __complete__");
  if (props.value !== null && !values.includes(props.value))
    throw new RangeError("Steps value must name an item or be null");
  return {
    items: props.steps.map((item) => ({
      value: item.value,
      title: item.label,
      disabled: item.disabled,
    })),
    value: props.value ?? COMPLETE,
    completedValues: props.steps.filter((item) => item.completed).map((item) => item.value),
    linear: false,
    orientation: layout,
  };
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
