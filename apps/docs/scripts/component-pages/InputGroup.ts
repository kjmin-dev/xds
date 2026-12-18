import type { Component } from "../components.ts";

export const InputGroupPage: Component = {
  name: "InputGroup",
  slug: "input-group",
  summary:
    "Combines a text input with leading or trailing text addons inside one bordered frame and focus ring.",
  guidance: [
    "Use `startAddon` and `endAddon` for fixed prefixes or units such as `https://`, `$`, or `USD`.",
    "Set `invalid` or `disabled` on `InputGroup` to match the wrapped field state.",
  ],
  example:
    'import { InputGroup, TextField } from "@acme/ui";\n\n<InputGroup startAddon="https://" endAddon=".acme.dev">\n  <TextField label="Subdomain" value={host} onChange={setHost} />\n</InputGroup>',
  exampleLanguage: "tsx",
  props: [
    { name: "startAddon", type: "string", description: "Leading text addon." },
    { name: "endAddon", type: "string", description: "Trailing text addon." },
    { name: "disabled", type: "boolean", description: "Shows disabled frame styling." },
    { name: "invalid", type: "boolean", description: "Shows invalid border styling." },
    { name: "children", type: "ReactNode", description: "Wrapped input control." },
  ],
  demo: "web",
  preview: "InputGroup",
};
