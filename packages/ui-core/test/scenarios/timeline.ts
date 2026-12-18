import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function timeline() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.Timeline({
        items: [
          {
            id: "deploy",
            title: "Production deploy",
            description: "Completed in 42s",
            timestamp: "2m ago",
            tone: "success",
          },
          {
            id: "checks",
            title: "Checks passed",
            timestamp: "10m ago",
            tone: "accent",
          },
        ],
      }),
    ),
  );
}
