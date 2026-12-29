import { createContext } from "react";

/** The part of an AppShell a component is drawn in. */
export type ShellSlot = {
  place: "beside" | "drawer";
  /**
   * Gives the slot beside the content the width of what is in it, which then brings its own
   * padding. Without one the slot is as wide as a sidebar, for what an app lays out by hand.
   */
  fit: (width: number | undefined) => void;
};

export const ShellSlotContext = createContext<ShellSlot | undefined>(undefined);
