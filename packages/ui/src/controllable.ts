import { onFormReset } from "@acme/ui-core";
import { type Ref, type RefCallback, type RefObject, useEffect, useState } from "react";

/**
 * The state of a control that the app may keep or leave to it. It is the app's while the app
 * gives the prop (`controlled`, from `isControlled`), and the control's own otherwise, from
 * `defaultValue`. Either way a change goes to `onChange`.
 */
export function useControllable<T>(
  controlled: boolean,
  value: T | undefined,
  defaultValue: T,
  onChange: ((value: T) => void) | undefined,
): readonly [T, (next: T) => void, () => void] {
  const [own, setOwn] = useState(defaultValue);
  const set = (next: T) => {
    if (!controlled) setOwn(next);
    onChange?.(next);
  };
  const reset = () => setOwn(defaultValue);
  return [controlled ? (value as T) : own, set, reset] as const;
}

/**
 * Sets a control that keeps its own state back to its default when its form is reset, as the
 * form sets the native field back. A controlled one shows what its owner gives it, whatever the
 * form does.
 */
export function useFormReset(
  elementRef: RefObject<Element | null>,
  controlled: boolean,
  reset: () => void,
): void {
  useEffect(() => {
    if (controlled) return undefined;
    return onFormReset(elementRef.current, reset);
  }, [elementRef, controlled, reset]);
}

/**
 * One ref from several: the component's own and the one the app gives. A ref the app passes in
 * the `ref` prop reaches the element it names, the native input or button.
 */
export function composeRefs<T>(...refs: readonly (Ref<T> | undefined)[]): RefCallback<T> {
  return (node) => {
    const cleanups = refs.map((ref) => {
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
      return undefined;
    });
    return () => {
      refs.forEach((ref, index) => {
        const cleanup = cleanups[index];
        if (typeof cleanup === "function") cleanup();
        else if (typeof ref === "function") ref(null);
        else if (ref) ref.current = null;
      });
    };
  };
}
