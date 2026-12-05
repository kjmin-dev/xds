import { onFormReset } from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { type Accessor, createEffect, createSignal, untrack } from "solid-js";

/**
 * The state of a control that the app may keep or leave to it. It is the app's while the app
 * gives the prop (`controlled`, from `isControlled`), and the control's own otherwise, from
 * `defaultValue`. Either way a change goes to `onChange`, read when the change comes. The state
 * is a plain value, never a function, which a signal would take for an update.
 */
export function createControllable<
  T extends string | number | boolean | null | undefined | readonly unknown[],
>(options: {
  controlled: Accessor<boolean>;
  value: Accessor<T>;
  defaultValue: Accessor<T>;
  onChange: (value: T) => void;
}): { value: Accessor<T>; set: (next: T) => void; reset: () => void } {
  // The default the control starts from; a later change of it shows only after a reset, as a
  // native field's does.
  const [own, setOwn] = createSignal<T>(untrack(options.defaultValue) as Exclude<T, Function>);
  return {
    value: () => (options.controlled() ? options.value() : own()),
    set: (next) => {
      if (!untrack(options.controlled)) setOwn(() => next);
      options.onChange(next);
    },
    reset: () => setOwn(() => untrack(options.defaultValue)),
  };
}

/**
 * Sets a control that keeps its own state back to its default when its form is reset, as the
 * form sets the native field back. A controlled one shows what its owner gives it, whatever the
 * form does.
 */
export function resetWithForm(
  element: () => Element | undefined,
  controlled: Accessor<boolean>,
  reset: () => void,
): void {
  createEffect(controlled, (isControlled) =>
    isControlled ? undefined : onFormReset(element(), reset),
  );
}

/**
 * One ref from the component's own and the one the app gives (`ref`, read when the element is
 * made), which reaches the native input or button. Solid hands a component a ref the app
 * writes as a variable as a function that sets it.
 */
export function composeRefs<T>(
  own: (element: T) => void,
  ref: () => JSX.Ref<T> | undefined,
): (element: T) => void {
  return (element) => {
    own(element);
    apply(ref(), element);
  };
}

function apply<T>(ref: JSX.Ref<T> | undefined, element: T): void {
  if (typeof ref === "function") (ref as (element: T) => void)(element);
  else if (Array.isArray(ref)) for (const each of ref) apply(each, element);
}
