import type { TourStep } from "../../tour.ts";
import { el, ui } from "../kit.ts";

const STEPS: readonly TourStep[] = [
  {
    id: "tokens",
    title: "Start with the tokens",
    description: "Every color, space and type style of a component comes from here.",
    target: "tour-tokens",
  },
  {
    id: "contract",
    title: "Then the contract",
    description: "It names what a component takes, the same on every client.",
    target: "tour-contract",
  },
  {
    id: "ready",
    title: "That is all",
    description: "A step without a target is in the middle of the window.",
  },
];

export const tour = () => [
  el(
    "div",
    { class: "grid max-w-2xl gap-4 sm:grid-cols-2" },
    ui.Card({ id: "tour-tokens", title: "Tokens", description: "Color, space, type and motion" }),
    ui.Card({ id: "tour-contract", title: "Contract", description: "Props, sizes and labels" }),
  ),
  el(
    "div",
    { class: "flex" },
    ui.Button({ onPress: () => ({ tourOpen: true, tourStep: 0 }) }, "Start the tour"),
  ),
  ui.Tour({
    open: ({ tourOpen }) => tourOpen,
    steps: STEPS,
    currentStep: ({ tourStep }) => tourStep,
    onStepChange: (_, tourStep) => ({ tourStep }),
    onOpenChange: (_, tourOpen) => ({ tourOpen }),
  }),
];
