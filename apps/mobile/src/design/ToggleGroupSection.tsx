import { bookmark, flag, layoutGrid, list, slidersHorizontal, star } from "@acme/tokens/icons";
import { ToggleGroup, type ToggleGroupOption } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

const VIEW_OPTIONS: readonly ToggleGroupOption<"grid" | "list" | "filters">[] = [
  { value: "grid", label: "Grid view", icon: layoutGrid, iconOnly: true },
  { value: "list", label: "List view", icon: list, iconOnly: true },
  { value: "filters", label: "Filter view", icon: slidersHorizontal, iconOnly: true },
];

const TAG_OPTIONS: readonly ToggleGroupOption<"starred" | "saved" | "flagged">[] = [
  { value: "starred", label: "Starred", icon: star },
  { value: "saved", label: "Saved", icon: bookmark },
  { value: "flagged", label: "Flagged", icon: flag, disabled: true },
];

const SIZE_OPTIONS: readonly ToggleGroupOption<"day" | "week" | "month">[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

export function ToggleGroupSection() {
  const [view, setView] = useState<("grid" | "list" | "filters")[]>(["grid"]);
  const [tags, setTags] = useState<("starred" | "saved" | "flagged")[]>(["starred"]);
  const [period, setPeriod] = useState<("day" | "week" | "month")[]>(["week"]);

  return (
    <Section title="Toggle group">
      <ToggleGroup label="Layout" options={VIEW_OPTIONS} values={view} onValuesChange={setView} />
      <ToggleGroup
        label="Markers"
        options={TAG_OPTIONS}
        values={tags}
        onValuesChange={setTags}
        multiple
      />
      <ToggleGroup
        label="Small period"
        options={SIZE_OPTIONS}
        values={period}
        onValuesChange={setPeriod}
        size="sm"
      />
      <ToggleGroup
        label="Large period"
        options={SIZE_OPTIONS}
        values={period}
        onValuesChange={setPeriod}
        size="lg"
      />
      <ToggleGroup label="Locked period" options={SIZE_OPTIONS} values={["day"]} disabled />
    </Section>
  );
}
