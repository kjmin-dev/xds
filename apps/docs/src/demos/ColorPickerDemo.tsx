import { ColorPicker } from "@acme/ui";
export function ColorPickerDemo() {
  return (
    <div className="min-h-96">
      <ColorPicker
        label="Accent color"
        defaultValue="#3366CC"
        swatches={["#3366CC", "#EB6500", "#FFF", "#000"]}
      />
    </div>
  );
}
