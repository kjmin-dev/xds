import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function tracker() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.Tracker({
        label: "Service uptime",
        segments: [
          { id: "1", tone: "success", label: "Operational" },
          { id: "2", tone: "warning", label: "Degraded" },
          { id: "3", tone: "danger", label: "Outage" },
          { id: "4", tone: "empty" },
        ],
      }),
    ),
  );
}
