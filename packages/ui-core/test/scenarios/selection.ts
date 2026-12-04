import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

export function selection(): Screen {
  const { ui, bind, screen } = builder<{ notifications: boolean; remember: boolean }>();
  return screen({ notifications: true, remember: true }, [
    ui.Switch({ label: "Notifications", ...bind("notifications", "checked") }),
    ui.Switch({ checked: true, onChange: keep, label: "Locked", disabled: true }),
    ui.Checkbox({ label: "Remember me", ...bind("remember", "checked") }),
    ui.Checkbox({ checked: false, onChange: keep, label: "Unchecked", disabled: true }),
  ]);
}
