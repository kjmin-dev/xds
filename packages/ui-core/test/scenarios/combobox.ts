import { builder, type Screen } from "../../src/preview/model.ts";

export const CITIES = [
  "Berlin",
  "Busan",
  "Lisbon",
  "Melbourne",
  "Osaka",
  "São Paulo",
  "Seoul",
  "Toronto",
].map((label) => ({
  value: label
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(" ", "-"),
  label,
}));

// A combobox the app keeps, with what it is given beside it, and one in a form that keeps its
// own, for the form's reset.
export function comboboxScreen(): Screen {
  const { ui, el, bind, screen } = builder<{ city: string | undefined }>();
  return screen({ city: "lisbon" }, [
    ui.Combobox({ label: "City", options: CITIES, ...bind("city") }),
    el("p", {}, "City: ", (state) => state.city ?? "none"),
    el(
      "form",
      {},
      ui.Combobox({ label: "Home city", options: CITIES, defaultValue: "seoul", name: "home" }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
  ]);
}
