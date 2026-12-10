export type DateTimePickerSize = "sm" | "md";

export type DateTimePickerBaseProps = {
  label: string;
  value?: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  step?: number;
  use24Hour?: boolean;
  placeholder?: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  size?: DateTimePickerSize;
};

export const DATE_TIME_PICKER_PARTS = {
  root: "acme-date-time-picker",
  label: "acme-date-time-picker__label",
  controls: "acme-date-time-picker__controls",
  slot: "acme-date-time-picker__slot",
  description: "acme-date-time-picker__description",
  error: "acme-date-time-picker__error",
} as const;

export type DateTimeParts = {
  date: string;
  time: string;
};

/** Splits an ISO local datetime (`YYYY-MM-DDTHH:mm`) into its date and time parts. */
export function parseDateTimeValue(value: string | undefined): DateTimeParts {
  if (!value) return { date: "", time: "" };
  const [rawDate = "", rawTime = ""] = value.split("T");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "";
  const timeMatch = /^(\d{2}:\d{2})/.exec(rawTime);
  return { date, time: timeMatch?.[1] ?? "" };
}

/** Combines a date (`YYYY-MM-DD`) and time (`HH:mm`) into a local ISO datetime string. */
export function formatDateTimeValue(date: string, time: string): string {
  if (!date && !time) return "";
  if (!date) return "";
  return `${date}T${time || "00:00"}`;
}
