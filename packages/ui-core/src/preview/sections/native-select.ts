import type { NativeSelectOption } from "../../native-select.ts";
import { bind, el, ui } from "../kit.ts";

const ROLES: readonly NativeSelectOption[] = [
  { value: "owner", label: "Owner", disabled: true },
  { value: "editor", label: "Editor" },
  { value: "viewer", label: "Viewer" },
];

export const nativeSelect = () => [
  el(
    "div",
    { class: "grid gap-6 sm:grid-cols-3" },
    ui.NativeSelect({ label: "Small", size: "sm", options: ROLES }),
    ui.NativeSelect({ label: "Member role", options: ROLES, ...bind("nativeRole") }),
    ui.NativeSelect({ label: "Large", size: "lg", options: ROLES }),
    ui.NativeSelect({ label: "Reviewer", options: ROLES, placeholder: "Choose a role" }),
    ui.NativeSelect({
      label: "Approver",
      options: ROLES,
      placeholder: "Choose a role",
      error: "Someone has to approve this.",
    }),
    ui.NativeSelect({ label: "Locked", options: ROLES, disabled: true }),
  ),
];
