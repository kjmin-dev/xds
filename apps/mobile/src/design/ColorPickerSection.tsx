import { ColorPicker } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";
export function ColorPickerSection() {
  const [value, setValue] = useState("#3366CC");
  return (
    <Section title="ColorPicker">
      <ColorPicker
        label="Accent color"
        value={value}
        onChange={setValue}
        description="Used for report highlights."
        swatches={["#3366CC", "#EB6500", "#FFF", "#000"]}
      />
      <ColorPicker label="Locked color" value="#663399" disabled />
    </Section>
  );
}
