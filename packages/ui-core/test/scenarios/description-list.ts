import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<Record<string, never>>();

export function descriptionList() {
  return screen(
    {},
    el(
      "div",
      {},
      ui.DescriptionList({
        items: [
          { id: "owner", term: "Owner", description: "Grace Hopper" },
          { id: "region", term: "Region", description: "us-west-2" },
        ],
        layout: "horizontal",
      }),
    ),
  );
}
