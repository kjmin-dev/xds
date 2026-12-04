import { builder, type Screen } from "../../src/preview/model.ts";

export const DELIVERY = [
  { value: "standard", label: "Standard", description: "Three to five working days. Free." },
  { value: "express", label: "Express", description: "The next working day. 9 euros." },
  { value: "pickup", label: "Pick up in a store" },
] as const;

export const SIZES = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
] as const;

export const SIZE_ERROR = "Choose a size to continue.";

export function radioGroup(): Screen {
  const { ui, bind, screen } = builder<{ delivery: string; size: string | undefined }>();
  return screen({ delivery: "standard", size: undefined }, [
    ui.RadioGroup({ label: "Delivery", options: DELIVERY, ...bind("delivery") }),
    ui.RadioGroup({
      label: "Size",
      options: SIZES,
      ...bind("size"),
      error: (state) => (state.size === undefined ? SIZE_ERROR : undefined),
    }),
  ]);
}
