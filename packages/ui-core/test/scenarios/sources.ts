import { builder, type Screen } from "../../src/preview/model.ts";

/** Inline citations, one of them with only a title, and the same sources as a list. */
export function sources(): Screen {
  const { ui, el, screen } = builder<{ selected: string }>();
  const items = [
    { id: "doc-1", title: "Spec", domain: "example.com", snippet: "Names of the parts." },
    { id: "doc-2", title: "Notes" },
  ];
  return screen({ selected: "" }, [
    ui.Button({}, "Before"),
    ui.Sources({ label: "Citations", items, onSelect: (_, selected) => ({ selected }) }),
    ui.Sources({
      label: "References",
      items: [{ id: "doc-3", title: "Guide", snippet: "Steps." }],
      variant: "list",
    }),
    el("output", { "aria-label": "Selected source" }, ({ selected }) => selected),
  ]);
}
