import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

// A checkbox for a group, mixed while some of the group are checked, and one whose app never
// clears its mixed state.
export function indeterminate(): Screen {
  const { ui, bind, screen } = builder<{ email: boolean; texts: boolean }>();
  return screen({ email: true, texts: false }, [
    ui.Checkbox({
      label: "All",
      checked: (state) => state.email && state.texts,
      indeterminate: (state) => state.email !== state.texts,
      onChange: (_, checked: boolean) => ({ email: checked, texts: checked }),
    }),
    ui.Checkbox({ label: "Email", ...bind("email", "checked") }),
    ui.Checkbox({ label: "Text messages", ...bind("texts", "checked") }),
    ui.Checkbox({ label: "Kept", checked: false, indeterminate: true, onChange: keep }),
  ]);
}
