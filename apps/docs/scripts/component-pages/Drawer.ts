import type { Component } from "../components.ts";

export const DrawerPage: Component = {
  name: "Drawer",
  slug: "drawer",
  summary: "A modal side panel for details, filters and short tasks.",
  guidance: [
    "Available on React, Solid, Vue, Svelte and GPUI. Use BottomSheet for the touch-native counterpart.",
    "side is logical: start and end follow the writing direction. The panel fits within a narrow viewport.",
    "Focus moves in, stays inside and returns to the opener. Escape closes an inner overlay before closing the panel.",
    "Set dismissible to false when an explicit action is required. This hides the close button and ignores Escape and the scrim; always provide a way to finish the task.",
  ],
  example:
    'import { Button, Drawer, TextField } from "@acme/ui";\n\n<Drawer title="Project details" open={open} onClose={() => setOpen(false)}\n  side="end" actions={<Button onPress={save}>Save</Button>}>\n  <TextField label="Project name" value={name} onChange={setName} />\n</Drawer>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "open",
      type: "boolean",
      description: "Required controlled visibility.",
    },
    {
      name: "title",
      type: "string",
      description: "Required visible heading and accessible name.",
    },
    {
      name: "description",
      type: "string",
      description: "Optional introduction beneath the heading.",
    },
    {
      name: "side",
      type: '"start" | "end"',
      description: "Logical placement; defaults to end.",
    },
    {
      name: "dismissible",
      type: "boolean",
      description:
        "Whether Escape, the scrim and close button may request dismissal; defaults to true.",
    },
    {
      name: "dismissOnPressOutside",
      type: "boolean",
      description:
        "Defaults to `true`. Set to `false` to keep a press on the backdrop alone from closing it, for a form that a stray press should not lose.",
    },
    {
      name: "returnFocus",
      type: "() => HTMLElement | null | undefined",
      description:
        "Web only. Gives the element that takes the focus as it closes, in place of the control that opened it, for a dialog that removes that control: `() => nextRow.current`.",
    },
    {
      name: "closeLabel",
      type: "string",
      description: "Overrides the close action name from Labels.",
    },
    {
      name: "onClose",
      type: "() => void",
      description: "Required dismissal request. The owner changes open.",
    },
    {
      name: "children",
      type: "ReactNode",
      description: "Scrollable body content inside the side panel.",
    },
    {
      name: "actions",
      type: "ReactNode",
      description: "Optional fixed footer actions at the bottom of the panel.",
    },
  ],
  demo: "web",
  preview: "Drawer",
};
