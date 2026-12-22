import { Button, Toolbar, ToggleGroup } from "@acme/ui";
import { useState } from "react";

const STYLES = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline" },
];

export function ToolbarDemo() {
  const [styles, setStyles] = useState<readonly string[]>(["bold"]);
  return (
    <Toolbar label="Text formatting">
      <ToggleGroup
        label="Style"
        size="sm"
        options={STYLES}
        multiple
        values={styles}
        onValuesChange={setStyles}
      />
      <Button size="sm" variant="ghost" onPress={() => setStyles([])}>
        Clear
      </Button>
    </Toolbar>
  );
}
