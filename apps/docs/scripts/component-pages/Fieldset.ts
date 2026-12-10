import type { Component } from "../components.ts";

export const FieldsetPage: Component = {
  name: "Fieldset",
  slug: "fieldset",
  summary:
    "Groups related form controls under a semantic legend with optional description and group error.",
  guidance: [
    "Use Fieldset to group related fields such as notification preferences or billing address inputs.",
    "Setting `disabled` dims and disables the grouped controls together.",
  ],
  example:
    'import { Checkbox, Fieldset } from "@acme/ui";\n\n<Fieldset legend="Notification defaults" description="Choose how updates reach your team.">\n  <Checkbox label="Email digest" checked={digest} onChange={setDigest} />\n</Fieldset>',
  exampleLanguage: "tsx",
  props: [
    { name: "legend", type: "string", description: "Required group heading." },
    { name: "description", type: "string", description: "Optional helper text for the group." },
    { name: "error", type: "string", description: "Group-level validation error." },
    { name: "disabled", type: "boolean", description: "Disables controls inside the fieldset." },
    { name: "children", type: "ReactNode", description: "Grouped form controls." },
  ],
  demo: "web",
  preview: "Fieldset",
};
