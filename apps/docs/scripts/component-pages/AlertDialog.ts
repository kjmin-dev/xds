import type { Component } from "../components.ts";

export const AlertDialogPage: Component = {
  name: "AlertDialog",
  slug: "alert-dialog",
  summary: "A modal confirmation dialog requiring an explicit confirm or cancel decision.",
  guidance: [
    "Use AlertDialog for irreversible or high-impact confirmations; use Dialog for general forms or informational modals.",
    "Clicking the scrim does not dismiss an AlertDialog. Escape cancels unless loading is true.",
    "Initial focus lands on the cancel button so accidental Enter presses do not trigger destructive actions.",
  ],
  example:
    'import { AlertDialog, Button } from "@acme/ui";\n\n<Button variant="danger" onPress={() => setOpen(true)}>Delete workspace</Button>\n<AlertDialog\n  open={open}\n  title="Delete workspace?"\n  description="This removes all projects and cannot be undone."\n  tone="danger"\n  confirmLabel="Delete"\n  onConfirm={handleDelete}\n  onCancel={() => setOpen(false)}\n  onOpenChange={setOpen}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "open", type: "boolean", description: "Controlled open state." },
    { name: "title", type: "string", description: "Required heading and accessible name." },
    { name: "description", type: "string", description: "Optional consequence explanation." },
    { name: "tone", type: '"default" | "danger"', description: "Defaults to `default`." },
    { name: "confirmLabel", type: "string", description: "Overrides `Labels.confirm`." },
    { name: "cancelLabel", type: "string", description: "Overrides `Labels.cancel`." },
    {
      name: "loading",
      type: "boolean",
      description: "Shows a spinner on confirm and blocks dismissal.",
    },
    {
      name: "returnFocus",
      type: "() => HTMLElement | null | undefined",
      description:
        "Web only. Gives the element that takes the focus as it closes, in place of the control that opened it, for a dialog that removes that control: `() => nextRow.current`.",
    },
    {
      name: "onConfirm",
      type: "() => void",
      description: "Called when the confirm action is pressed.",
    },
    {
      name: "onCancel",
      type: "() => void",
      description: "Called when the cancel action or Escape is pressed.",
    },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Called when visibility changes.",
    },
  ],
  demo: "web",
  preview: "AlertDialog",
};
