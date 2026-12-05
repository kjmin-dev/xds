import { ToggleGroup } from "@acme/ui";
import { useState } from "react";

const FORMAT = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline" },
  { value: "locked", label: "Locked", disabled: true },
];

const VIEW = [
  { value: "list", label: "List", icon: "list" as const, iconOnly: true },
  { value: "grid", label: "Grid", icon: "layout-grid" as const, iconOnly: true },
  { value: "calendar", label: "Calendar", icon: "calendar" as const, iconOnly: true },
];

export function ToggleGroupDemo() {
  const [format, setFormat] = useState<string[]>(["bold"]);
  const [view, setView] = useState<string[]>(["list"]);
  return (
    <div className="flex flex-col gap-4">
      <ToggleGroup
        label="Text formatting"
        options={FORMAT}
        multiple
        values={format}
        onValuesChange={setFormat}
      />
      <ToggleGroup
        label="Layout view"
        options={VIEW}
        size="sm"
        values={view}
        onValuesChange={setView}
      />
    </div>
  );
}
