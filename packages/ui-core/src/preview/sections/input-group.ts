import { el, keep, ui } from "../kit.ts";

export const inputGroup = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-sm" },
    ui.InputGroup(
      { startAddon: "https://", endAddon: ".acme.dev" },
      ui.TextField({ label: "Subdomain", value: "design", onChange: keep }),
    ),
    ui.InputGroup(
      { startAddon: "$", endAddon: "USD", invalid: true },
      ui.TextField({ label: "Amount", value: "0", onChange: keep }),
    ),
  ),
];
