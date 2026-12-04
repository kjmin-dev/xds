import { builder, type Screen } from "../../src/preview/model.ts";

export const QUESTIONS = [
  { value: "cancel", title: "Can I cancel at any time?", content: "Yes, until the period ends." },
  { value: "seats", title: "How are seats counted?", content: "Each person takes a seat." },
] as const;

export const PREFERENCES = [
  { value: "notifications", title: "Notifications", content: "Choose what you hear about." },
  { value: "privacy", title: "Privacy", content: "Choose who can see your profile." },
] as const;

export function accordion(): Screen {
  const { ui, bind, screen } = builder<{ question: string[]; preferences: string[] }>();
  return screen({ question: ["seats"], preferences: ["notifications"] }, [
    ui.Accordion({ items: QUESTIONS, ...bind("question", "expanded") }),
    ui.Accordion({ items: PREFERENCES, ...bind("preferences", "expanded"), multiple: true }),
  ]);
}
