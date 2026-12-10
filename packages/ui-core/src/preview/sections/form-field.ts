import { el, ui } from "../kit.ts";

export const formField = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-md" },
    ui.FormField(
      {
        label: "Workspace slug",
        required: true,
        description: "Lowercase letters and hyphens only.",
      },
      ui.TextField({ label: "Slug", placeholder: "acme-design" }),
    ),
  ),
];
