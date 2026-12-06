// Menu and Tooltip take the control that opens them as an element, as in every web library:
// `<Menu trigger={<Button>Actions</Button>} />`, `<Tooltip label="Search"><IconButton /></Tooltip>`.
// The overlay's machine has props for that control (its id, aria and event handlers), and they
// reach the Button or IconButton through this context, so an app never wires them up itself.
//
// The overlay injects its own `mergeProps` function alongside the props so non-overlay controls
// like Button and IconButton do not depend on Zag when rendered outside an overlay.

import { type Accessor, createContext, merge, useContext } from "solid-js";

/** The props an overlay's machine has for the control that opens it. */
export type TriggerProps = Record<string, unknown>;

/** Framework/overlay-supplied reactive merger that composes Solid accessors and Zag attributes. */
export type TriggerMerge = (
  ...sources: readonly (TriggerProps | Accessor<TriggerProps>)[]
) => TriggerProps;

/** Trigger props accessor together with the merger supplied by the enclosing overlay. */
export type TriggerBinding = {
  readonly props: Accessor<TriggerProps>;
  readonly merge: TriggerMerge;
};

/** Not exported from the package: only this package's controls and overlays use it. */
export const TriggerContext = createContext<TriggerBinding | null>(null);

/**
 * For an overlay: its trigger props, joined with those of any overlay around it, to provide
 * as `<TriggerContext value={...}>` around the control. A Tooltip around a Menu's button gives
 * the button both sets; the handlers of both run.
 */
export function provideTrigger(own: Accessor<TriggerProps>, mergeFn: TriggerMerge): TriggerBinding {
  const outer = useContext(TriggerContext);
  if (!outer) return { props: own, merge: mergeFn };
  const merged = mergeFn(outer.props, own);
  return { props: () => merged, merge: mergeFn };
}

/**
 * For a control that can open an overlay: its own props, after those of the overlays it opens.
 * Its own attributes win, its own handlers run first, and its class is added to theirs, so the
 * own class must be a string. While `inert` is true, as for a loading button, the overlays get
 * none of its events and so do not open. The app's root attributes (`root`) come before the
 * overlays': an overlay finds its trigger by the id it gives it. Spread the result on the
 * element.
 */
export function withTrigger<T extends object>(
  own: Accessor<T>,
  inert?: Accessor<boolean>,
  root: object = {},
): T {
  const binding = useContext(TriggerContext);
  if (!binding) return merge(root, own) as unknown as T;
  const overlays = () => {
    const props = binding.props();
    if (!inert?.()) return props;
    return Object.fromEntries(Object.entries(props).filter(([key]) => !key.startsWith("on")));
  };
  return binding.merge(root as TriggerProps, overlays, own as Accessor<TriggerProps>) as T;
}
