import { isControlled, onFormReset } from "@acme/ui-core";

/**
 * The state of a control that the app may keep or leave to it (see `controllable`). A change is
 * an `S`, which may be narrower than the state: a group with nothing chosen is changed only to a
 * choice.
 */
export type Controllable<T, S extends T = T> = {
  /** Whether the app keeps the state: it gives the prop, even as `undefined`. */
  readonly controlled: boolean;
  /** The app's value while it keeps it, the control's own otherwise. */
  readonly current: T;
  /** Takes a change: the control keeps it unless the app does, and `onChange` hears it. */
  set(next: S): void;
  /** Puts the control's own state back to its default. */
  reset(): void;
};

/**
 * The state of a control that the app may keep or leave to it. It is the app's while `props`,
 * the component's rest props, hold `name`, even as `undefined`, and the control's own otherwise,
 * starting from `initial`. Either way a change goes to `onChange`. Call it while the component is
 * set up.
 */
export function controllable<T, S extends T = T>(
  props: () => object,
  name: string,
  given: () => T,
  initial: () => T,
  onChange: () => ((value: S) => void) | undefined,
): Controllable<T, S> {
  // Asked again on each read: Svelte's props answer `in` from what the owner passes now.
  const controlled = $derived(isControlled(props(), name));
  let own = $state.raw(initial());
  const current = $derived(controlled ? given() : own);
  return {
    get controlled() {
      return controlled;
    },
    get current() {
      return current;
    },
    set(next) {
      if (!controlled) own = next;
      onChange()?.(next);
    },
    reset() {
      own = initial();
    },
  };
}

/**
 * Sets a control that keeps its own state back to its default when its form is reset, as the
 * form sets the native field back. A controlled one shows what its owner gives it, whatever the
 * form does. Call it while the component is set up.
 */
export function followFormReset(
  element: () => Element | undefined,
  state: Pick<Controllable<unknown>, "controlled" | "reset">,
): void {
  $effect(() => {
    if (state.controlled) return;
    return onFormReset(element(), () => state.reset());
  });
}
