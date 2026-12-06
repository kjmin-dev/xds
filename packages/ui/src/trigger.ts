// Menu and Tooltip take the control that opens them as an element:
// `<Menu trigger={<Button>Actions</Button>} />`, `<Tooltip label="Search"><IconButton /></Tooltip>`.
// The overlay's machine has props for that control (its id, aria and event handlers), and they
// reach the Button or IconButton through this context, so an app never wires them up itself.
//
// The overlay injects its own `mergeProps` function alongside the props so non-overlay controls
// like Button and IconButton do not depend on Zag when rendered outside an overlay.

import { createContext, useContext } from "react";

/** The props an overlay's machine has for the control that opens it. */
export type TriggerProps = Record<string, unknown>;

/** Framework/overlay-supplied merger that composes handlers, classes, styles, and Zag attributes. */
export type TriggerMerge = (...sets: readonly (TriggerProps | undefined)[]) => TriggerProps;

/** Trigger props together with the merger supplied by the enclosing overlay. */
export type TriggerBinding = {
  readonly props: TriggerProps;
  readonly merge: TriggerMerge;
};

/** Not exported from the package: only this package's controls and overlays use it. */
export const TriggerContext = createContext<TriggerBinding | null>(null);

/**
 * For an overlay: its trigger props, joined with those of any overlay around it, to provide as
 * `<TriggerContext value={...}>` around the control. A Tooltip around a Menu's button gives the
 * button both sets; the handlers of both run.
 */
export function useProvideTrigger(own: TriggerProps, merge: TriggerMerge): TriggerBinding {
  const outer = useContext(TriggerContext);
  return {
    props: outer ? merge(outer.props, own) : own,
    merge,
  };
}

/**
 * For a control that can open an overlay: its own props, after those of the overlays it opens.
 * Its own attributes win but for its id, its own handlers run first, and its class is added to
 * theirs. While `inert` is true, as for a loading button, the overlays get none of its events
 * and so do not open. Spread the result on the element.
 */
export function useTrigger<T extends object>(own: T, inert = false): T {
  const binding = useContext(TriggerContext);
  if (binding === null) return own;
  const trigger = binding.props;
  const overlays = inert
    ? Object.fromEntries(Object.entries(trigger).filter(([key]) => !key.startsWith("on")))
    : trigger;
  const merged = binding.merge(overlays, own as TriggerProps);
  // The overlay's parts point at the control by the id the overlay gives it, so that id wins over
  // one the app gives the control.
  return (trigger.id === undefined ? merged : { ...merged, id: trigger.id }) as T;
}
