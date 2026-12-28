import type { Component } from "../components.ts";

export const TagInputPage: Component = {
  name: "TagInput",
  slug: "tag-input",
  summary: "A multi-value text input that commits entries as removable tag chips.",
  guidance: [
    "Press Enter or comma to commit a tag; press Backspace on an empty input to remove the last tag.",
    "Use `maxTags` and `allowDuplicates` to enforce list constraints, and `suggestions` for quick-pick options.",
  ],
  example:
    'import { TagInput } from "@acme/ui";\n\n<TagInput\n  label="Reviewers"\n  values={tags}\n  onValuesChange={setTags}\n  placeholder="Add a tag..."\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Visible field label." },
    { name: "values", type: "string[]", description: "Controlled list of tags." },
    { name: "defaultValues", type: "string[]", description: "Initial uncontrolled tags." },
    { name: "suggestions", type: "string[]", description: "Optional suggested tags." },
    { name: "placeholder", type: "string", description: "Input placeholder when empty." },
    { name: "description", type: "string", description: "Helper text below the input." },
    { name: "error", type: "string", description: "Validation error message." },
    { name: "maxTags", type: "number", description: "Maximum number of tags allowed." },
    {
      name: "allowDuplicates",
      type: "boolean",
      description: "Allows duplicate tag entries; defaults to false.",
    },
    { name: "disabled", type: "boolean", description: "Disables adding or removing tags." },
    {
      name: "name",
      type: "string",
      description: "Web only. The name it is submitted under with a form, once for every tag.",
    },
    { name: "size", type: '"sm" | "md"', description: "Defaults to `md`." },
    {
      name: "removeLabel",
      type: "string",
      description: "Overrides `Labels.removeItem` (`{name}`).",
    },
    {
      name: "onValuesChange",
      type: "(values: string[]) => void",
      description: "Called when tags are added or removed.",
    },
  ],
  demo: "web",
  preview: "TagInput",
};
