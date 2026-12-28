import { builder, type Screen } from "../../src/preview/model.ts";

/** Fields around controls of the app's own, and around ones that describe themselves. */
export function formField(): Screen {
  const { ui, el, screen } = builder<{ error: string | undefined }>();
  return screen({ error: undefined }, [
    ui.FormField(
      {
        label: "Tax ID",
        description: "On your invoices",
        error: (state) => state.error,
        required: true,
        htmlFor: "tax-id",
      },
      el("input", { id: "tax-id" }),
    ),
    ui.FormField({ label: "Notes", description: "For your team" }, el("textarea", {})),
    ui.FormField(
      { label: "Contact", description: "We answer in a day" },
      ui.TextField({ label: "Email", description: "Of the owner" }),
    ),
    ui.FormField(
      { label: "Avatar", description: "Up to 2 MB", required: true },
      ui.Button({}, "Choose a file"),
    ),
    ui.Button({ onPress: () => ({ error: "Not a tax ID" }) }, "Fail"),
    ui.Button({ onPress: () => ({ error: undefined }) }, "Pass"),
  ]);
}
