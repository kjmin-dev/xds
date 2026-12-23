import type { NativeSelectOption } from "../../src/native-select.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const ROLES: readonly NativeSelectOption[] = [
  { value: "owner", label: "Owner", disabled: true },
  { value: "admin", label: "Admin" },
  { value: "member", label: "Member" },
];

export function nativeSelect(): Screen {
  const { ui, el, screen } = builder<{ role: string; heard: string }>();
  return screen({ role: "member", heard: "" }, [
    el(
      "form",
      { id: "roles" },
      ui.NativeSelect({
        label: "Role",
        options: ROLES,
        value: (state) => state.role,
        onChange: (_, role) => ({ role }),
      }),
      ui.NativeSelect({
        label: "Own",
        options: ROLES,
        placeholder: "Choose a role",
        onChange: (_, heard) => ({ heard }),
      }),
      ui.NativeSelect({ label: "First", options: ROLES }),
      ui.NativeSelect({ label: "Kept", options: ROLES, value: "admin", onChange: () => undefined }),
      ui.NativeSelect({ label: "Wrong", options: ROLES, error: "Choose another role." }),
    ),
    el("output", { "aria-label": "Role chosen" }, (state) => state.role),
    el("output", { "aria-label": "Own chosen" }, (state) => state.heard),
  ]);
}
