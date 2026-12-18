import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function statusDot() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.StatusDot({ tone: "success", label: "Online", pulse: true }),
      ui.StatusDot({ tone: "danger", label: "Outage" }),
    ),
  );
}
