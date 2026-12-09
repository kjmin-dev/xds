import type { Component } from "../components.ts";

export const FormFieldPage: Component = {
  name: "FormField",
  slug: "form-field",
  summary:
    "A form control wrapper providing consistent label, required marker, description, and error presentation.",
  guidance: [
    "Use FormField when composing custom inputs that do not already render their own label, helper text, and error.",
    "Pass `htmlFor` on the web to associate the label with a native input ID.",
  ],
  example:
    'import { FormField, TextField } from "@acme/ui";\n\n<FormField label="Workspace slug" required description="Lowercase letters and hyphens only.">\n  <TextField label="Slug" value={slug} onChange={setSlug} />\n</FormField>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Visible field label." },
    { name: "htmlFor", type: "string", description: "Web-only input ID linked by the label." },
    {
      name: "description",
      type: "string",
      description: "Helper text shown when there is no error.",
    },
    { name: "error", type: "string", description: "Error message replacing description." },
    { name: "required", type: "boolean", description: "Shows a required indicator." },
    { name: "disabled", type: "boolean", description: "Dims the field wrapper." },
    { name: "children", type: "ReactNode", description: "The wrapped control." },
  ],
  demo: "web",
  preview: "FormField",
};
