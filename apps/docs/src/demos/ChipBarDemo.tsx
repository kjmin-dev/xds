import { ban, checkCheck, eye, flag, messageSquare, user } from "@acme/tokens/icons";
import { Chip, ChipBar, type IconGlyph } from "@acme/ui";
import { useFilters } from "./use-filters.ts";

const FILTERS = [
  { value: "open", label: "Open", icon: flag },
  { value: "mine", label: "Assigned to me", icon: user },
  { value: "mentions", label: "Mentions", icon: messageSquare },
  { value: "review", label: "Needs review", icon: eye },
  { value: "blocked", label: "Blocked", icon: ban },
  { value: "done", label: "Done this week", icon: checkCheck },
] as const satisfies readonly { value: string; label: string; icon: IconGlyph }[];

export function ChipBarDemo() {
  const [on, toggle] = useFilters(["open", "review"]);
  return (
    // Narrower than its chips, so the row scrolls.
    <div className="max-w-sm">
      <ChipBar label="Filter the tasks">
        {FILTERS.map((filter) => (
          <Chip
            key={filter.value}
            label={filter.label}
            iconStart={filter.icon}
            selected={on.includes(filter.value)}
            onPress={() => toggle(filter.value)}
          />
        ))}
      </ChipBar>
    </div>
  );
}
