import type { Component } from "../components.ts";
export const RatingPage: Component = {
  name: "Rating",
  slug: "rating",
  summary: "A star rating with optional half steps.",
  guidance: ["Use readOnly for a calculated average and allowHalf to display fractional scores."],
  example:
    'import { Rating } from "@acme/ui";\n\n<Rating label="Review" defaultValue={3.5} allowHalf />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible group name.",
    },
    {
      name: "value",
      type: "number",
      description: "Controlled rating between zero and max.",
    },
    {
      name: "defaultValue",
      type: "number",
      description: "Initial web value and form reset value.",
    },
    {
      name: "max",
      type: "number",
      description: "Number of stars, five by default.",
    },
    {
      name: "allowHalf",
      type: "boolean",
      description: "Allow half-star steps.",
    },
    {
      name: "size",
      type: '"sm" | "md" | "lg"',
      description: "sm, md or lg.",
    },
    {
      name: "readOnly",
      type: "boolean",
      description: "Display a value without interaction.",
    },
    {
      name: "disabled",
      type: "boolean",
      description: "Disable input and form submission.",
    },
    {
      name: "name",
      type: "string",
      description: "Field name for web form submission.",
    },
    {
      name: "onChange",
      type: "(value: number) => void",
      description: "Receives the new rating.",
    },
  ],
  demo: "web",
  preview: "Rating",
};
