import { eye, messageSquare } from "@acme/tokens/icons";
import { Chip } from "@acme/ui";
import { Row } from "./layout.tsx";
import { useFilters } from "./use-filters.ts";

export function ChipDemo() {
  const [on, toggle] = useFilters(["review"]);
  return (
    <Row>
      <Chip label="Open" selected={on.includes("open")} onPress={() => toggle("open")} />
      <Chip
        label="Needs review"
        iconStart={eye}
        selected={on.includes("review")}
        onPress={() => toggle("review")}
      />
      <Chip
        label="Mentions"
        iconStart={messageSquare}
        selected={on.includes("mentions")}
        onPress={() => toggle("mentions")}
      />
      <Chip label="Archived" disabled />
    </Row>
  );
}
