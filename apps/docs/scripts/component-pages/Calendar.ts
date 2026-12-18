import type { Component } from "../components.ts";

export const CalendarPage: Component = {
  name: "Calendar",
  slug: "calendar",
  summary: "Inline calendar grid for choosing a single day without opening a popup or sheet.",
  guidance: [
    "Use `Calendar` when the date grid should remain visible inline on the screen.",
    "For compact form fields that open on demand, use `DatePicker` instead.",
  ],
  example:
    'import { Calendar } from "@acme/ui";\n\n<Calendar label="Schedule date" value={date} onChange={setDate} />',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Accessible name of the calendar grid." },
    { name: "value", type: "IsoDate", description: "Selected day (`YYYY-MM-DD`)." },
    { name: "min", type: "IsoDate", description: "Earliest selectable day." },
    { name: "max", type: "IsoDate", description: "Latest selectable day." },
    { name: "disabled", type: "boolean", description: "Disables date selection." },
    { name: "previousLabel", type: "string", description: "Overrides `Labels.previousMonth`." },
    { name: "nextLabel", type: "string", description: "Overrides `Labels.nextMonth`." },
    { name: "locale", type: "string", description: "Fixed BCP 47 locale on the web." },
    {
      name: "onChange",
      type: "(value: IsoDate) => void",
      description: "Called when a day is chosen.",
    },
  ],
  demo: "web",
  preview: "Calendar",
};
