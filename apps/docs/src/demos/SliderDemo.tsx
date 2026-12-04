import { Slider } from "@acme/ui";
import { useState } from "react";

export function SliderDemo() {
  const [volume, setVolume] = useState(60);
  const [size, setSize] = useState(16);
  return (
    <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      <Slider label="Volume" value={volume} onChange={setVolume} showValue />
      <Slider
        label="Font size"
        min={12}
        max={24}
        step={2}
        value={size}
        onChange={setSize}
        showValue
      />
      <Slider label="Brightness" value={volume} onChange={setVolume} />
      <Slider label="Locked" value={30} onChange={() => {}} disabled showValue />
    </div>
  );
}
