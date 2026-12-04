import { bind, el, ui } from "../kit.ts";

const QUESTIONS = [
  {
    value: "cancel",
    title: "Can I cancel at any time?",
    content: "Yes. The plan stays active until the end of the period you paid for.",
  },
  {
    value: "seats",
    title: "How are seats counted?",
    description: "Guests are free",
    content: "Each person with an account in the workspace takes a seat. Guests do not.",
  },
  {
    value: "invoice",
    title: "Where do I find my invoices?",
    content: "Under Settings, then Billing. Each invoice can be downloaded as a PDF.",
  },
];

const PREFERENCES = [
  {
    value: "notifications",
    title: "Notifications",
    description: "Mentions, replies and reminders",
    content: "Choose what you hear about, and whether by email or in the app.",
  },
  {
    value: "privacy",
    title: "Privacy",
    content: "Choose who can see your profile and your activity.",
  },
  {
    value: "language",
    title: "Language and region",
    content: "The language of the app, and how dates and numbers are written.",
  },
];

export const accordion = () => [
  el(
    "div",
    { class: "grid items-start gap-8 sm:grid-cols-2" },
    el(
      "div",
      { class: "flex flex-col gap-2" },
      ui.Text({ variant: "label", tone: "secondary" }, "One at a time"),
      ui.Accordion({ items: QUESTIONS, ...bind("question", "expanded") }),
    ),
    el(
      "div",
      { class: "flex flex-col gap-2" },
      ui.Text({ variant: "label", tone: "secondary" }, "Several at once"),
      ui.Accordion({ items: PREFERENCES, ...bind("preferences", "expanded"), multiple: true }),
    ),
  ),
];
