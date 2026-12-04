import { builder, type Screen } from "../../src/preview/model.ts";
import type { TableSort } from "../../src/table.ts";

export const PLANETS = [
  { id: "mercury", name: "Mercury", moons: 0 },
  { id: "earth", name: "Earth", moons: 1 },
  { id: "jupiter", name: "Jupiter", moons: 95 },
] as const;

export const NO_PLANETS = "No planets yet.";

/**
 * A table of planets whose sort the screen keeps and applies to the rows, as an app does, and
 * an empty one.
 */
export function table(): Screen {
  const { ui, el, screen } = builder<{ sort: TableSort | undefined }>();
  const rows = (sort: TableSort | undefined) => {
    const sorted = [...PLANETS];
    if (sort?.column === "moons") sorted.sort((a, b) => a.moons - b.moons);
    if (sort?.column === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort?.direction === "descending") sorted.reverse();
    return sorted.map((planet) => ({ id: planet.id, cells: [planet.name, String(planet.moons)] }));
  };
  return screen({ sort: undefined }, [
    ui.Table({
      label: "Planets",
      columns: [
        { key: "name", label: "Planet", sortable: true },
        { key: "moons", label: "Moons", align: "end", sortable: true },
      ],
      rows: (state) => rows(state.sort),
      sort: (state) => state.sort,
      onSortChange: (_, sort) => ({ sort }),
    }),
    el("p", {}, "Sorted: ", (state) =>
      state.sort ? `${state.sort.column} ${state.sort.direction}` : "none",
    ),
    ui.Table({
      label: "Moons",
      columns: [{ key: "name", label: "Moon" }],
      rows: [],
      empty: NO_PLANETS,
    }),
  ]);
}
