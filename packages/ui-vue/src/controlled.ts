// A native input shows what was typed whether or not its owner took it: Vue writes `value` and
// `checked` only when the model changes, and a model whose owner keeps the old value does not
// change. A controlled field, as React's are, whose owner keeps the old value puts it back:
// `keepValue` and `keepChecked` do that, once the owner's update has been drawn. A field left
// without a value keeps its own, with `useControllable`.

import { isControlled, onFormReset } from "@acme/ui-core";
import {
  type ComputedRef,
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
} from "vue";

/** After the model's update: puts the owner's value back into a field that did not take it. */
export function keepValue(
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: () => string,
): void {
  void nextTick(() => {
    if (element.value !== value()) element.value = value();
  });
}

/** After the model's update: puts the owner's state back into a checkbox or radio. */
export function keepChecked(element: HTMLInputElement, checked: () => boolean): void {
  void nextTick(() => {
    if (element.checked !== checked()) element.checked = checked();
  });
}

/**
 * The state of a control that the app may keep or leave to it. It is the app's while the app
 * gives the prop `name`, even as `undefined`, and the control's own otherwise, from `initial`.
 * Either way a change goes to `emit`, the update event of `v-model:<name>`.
 *
 * Not defineModel, which keeps a value of its own whenever the owner does not both give the prop
 * and listen to its update: a control given a value and no listener would then change, where
 * every web library shows the value it is given. Its own value starts from another prop, the
 * default, which defineModel's default cannot read.
 */
export function useControllable<T>(
  name: string,
  given: () => T | undefined,
  initial: () => T,
  emit: (value: T) => void,
): {
  value: ComputedRef<T>;
  controlled: () => boolean;
  set: (next: T) => void;
  reset: () => void;
} {
  const instance = getCurrentInstance();
  // What the owner passed, not the props Vue resolves, which hold every declared prop whether it
  // was given or not. Read at each use: the owner's next draw brings a new vnode.
  const controlled = () => isControlled(instance?.vnode.props ?? {}, name);
  const own = shallowRef(initial());
  const value = computed(() => (controlled() ? (given() as T) : own.value));
  return {
    value,
    controlled,
    set: (next) => {
      if (!controlled()) own.value = next;
      emit(next);
    },
    reset: () => {
      own.value = initial();
    },
  };
}

/**
 * Sets a control that keeps its own state back to its default when its form is reset, as the
 * form sets the native field back. A controlled one shows what its owner gives it, whatever the
 * form does.
 *
 * The form sets a field back to its `defaultValue` or `defaultChecked`, which the controls keep
 * equal to what they show, as React does: Vue writes neither, and a field the form emptied while
 * its state stayed the same would not be drawn again. The form's reset then leaves the field as
 * it is, and this sets the state, and so the field, back to the component's default.
 */
export function useFormReset(
  element: () => Element | null | undefined,
  controlled: () => boolean,
  reset: () => void,
): void {
  let stop: (() => void) | undefined;
  onMounted(() => {
    if (!controlled()) stop = onFormReset(element(), reset);
  });
  onBeforeUnmount(() => stop?.());
}

/**
 * A native field's default, which `useFormReset` keeps equal to its state. Vue's types for the
 * DOM list neither property, which Vue sets as a property all the same. Bind it with `v-bind`.
 */
export function formDefault(
  attributes: { defaultValue: string } | { defaultChecked: boolean },
): Record<string, unknown> {
  return attributes;
}

/**
 * What a component that is focused through a native element exposes on its instance: `focus`,
 * `blur`, and `element`, which returns the element itself, as React's `ref` reaches it.
 */
export function focusable<E extends HTMLElement>(element: () => E | null | undefined) {
  return {
    focus: (options?: FocusOptions) => element()?.focus(options),
    blur: () => element()?.blur(),
    element: () => element() ?? null,
  };
}
