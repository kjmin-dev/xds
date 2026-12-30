import type * as pinInput from "@zag-js/pin-input";
import { type ComponentLabels, countLabel } from "./labels.ts";

export type PinInputBaseProps = {
  label: string;
  value?: string;
  defaultValue?: string;
  length?: number;
  type?: "numeric" | "alphanumeric";
  mask?: boolean;
  otp?: boolean;
  disabled?: boolean;
  description?: string;
  error?: string;
  name?: string;
  digitLabel?: string;
};

/** Preserve empty middle slots when a controlled owner echoes the joined code back. */
export function pinSlots(
  value: string,
  length: number,
  previous: readonly string[] = [],
): string[] {
  if (!Number.isInteger(length) || length < 1 || length > 32)
    throw new RangeError("PinInput length must be an integer from 1 to 32");
  // Codes contain ASCII digits or letters, so a code unit is one cell.
  const source = previous.join("") === value ? previous : value.split("");
  return Array.from({ length }, (_, index) => source[index] ?? "");
}

export function pinInputMachineProps(
  props: PinInputBaseProps,
  labels: ComponentLabels,
): Omit<pinInput.Props, "id"> {
  return {
    count: props.length ?? 6,
    validationType: props.type ?? "numeric",
    mask: props.mask,
    otp: props.otp ?? true,
    disabled: props.disabled,
    invalid: props.error !== undefined,
    name: props.name,
    translations: {
      inputLabel: (index, length) => countLabel(props.digitLabel ?? labels.pinDigit, index, length),
    },
  };
}

/** What an empty cell shows: a circle, but for the one that the person types in. */
export function pinPlaceholder(cell: { focused: boolean }): string {
  return cell.focused ? "" : "○";
}

/** Whether `slots` has an empty cell before a later filled cell. */
export function hasPinHole(slots: readonly string[]): boolean {
  const lastFilled = slots.findLastIndex(Boolean);
  for (let index = 0; index < lastFilled; index++) {
    if (!slots[index]) return true;
  }
  return false;
}

/**
 * Clears one cell while keeping later positions stable whenever every remaining filled cell stays
 * reachable under Zag's `focusedIndex <= filledValueLength` clamp. Opening a second empty gap
 * before a trailing character compacts the cleared slot out so trailing cells stay reachable.
 */
export function deletePinSlot(value: readonly string[], target: number): string[] {
  const cleared = value.map((cell, index) => (index === target ? "" : cell));
  const lastFilled = cleared.findLastIndex(Boolean);
  const filledCount = cleared.filter(Boolean).length;
  if (lastFilled > filledCount) {
    return [...value.slice(0, target), ...value.slice(target + 1), ""];
  }
  return cleared;
}

/** Restores visible cell inputs and the hidden input to `slots` after a native form reset. */
export function syncPinInputElements(
  element: Element | null | undefined,
  slots: readonly string[],
): void {
  if (!element) return;
  const inputs = element.querySelectorAll<HTMLInputElement>('input[data-part="input"]');
  inputs.forEach((input, index) => {
    const next = slots[index] ?? "";
    if (input.value !== next) input.value = next;
  });
  const hidden = element.querySelector<HTMLInputElement>('input[aria-hidden="true"]');
  const joined = slots.join("");
  if (hidden && hidden.value !== joined) hidden.value = joined;
}

/** Keeps controlled PinInput DOM inputs in sync and resets uncontrolled state on form reset. */
export function onPinInputFormReset(
  element: Element | null | undefined,
  options: {
    controlled: () => boolean;
    slots: () => readonly string[];
    reset: () => readonly string[];
  },
): () => void {
  const form = element?.closest("form");
  if (!form) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listener = () => {
    timer = setTimeout(() => {
      if (options.controlled()) {
        syncPinInputElements(element, options.slots());
      } else {
        const initial = options.reset();
        queueMicrotask(() => syncPinInputElements(element, initial));
      }
    });
  };
  form.addEventListener("reset", listener);
  return () => {
    form.removeEventListener("reset", listener);
    clearTimeout(timer);
  };
}

/** Cell deletion keeps later positions stable while every trailing cell remains reachable. */
export function pinInputKeyDown(
  event: {
    key: string;
    isComposing?: boolean;
    nativeEvent?: { isComposing: boolean };
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    currentTarget: EventTarget | null;
    preventDefault(): void;
  },
  index: number,
  value: readonly string[],
  setValue: (value: string[]) => void,
): void {
  if (
    event.isComposing ||
    event.nativeEvent?.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    (event.key !== "Backspace" && event.key !== "Delete")
  )
    return;
  event.preventDefault();
  const target = event.key === "Backspace" && !value[index] ? Math.max(0, index - 1) : index;
  setValue(deletePinSlot(value, target));
  if (event.key === "Backspace") {
    const input = event.currentTarget as HTMLInputElement;
    const inputs = input.parentElement?.querySelectorAll<HTMLInputElement>("input");
    inputs?.[Math.max(0, target - (value[index] ? 1 : 0))]?.focus();
  }
}

/**
 * WebKit can deliver input before React's focus update reaches the machine. Restore the
 * actual edited cell immediately when a character is rejected, rather than relying on the
 * machine's previously focused cell. Whole-code paste and composition stay with the machine.
 */
export function restoreInvalidPinCharacter(
  event: { currentTarget: EventTarget | null; nativeEvent?: Event; isComposing?: boolean },
  index: number,
  values: readonly string[],
  type: PinInputBaseProps["type"],
): void {
  const native = event.nativeEvent ?? event;
  if ("isComposing" in native && native.isComposing) return;
  const input = event.currentTarget as HTMLInputElement;
  const previous = values[index] ?? "";
  const characters = Array.from(input.value).length;
  if (characters !== 1 && (characters !== 2 || !previous || !input.value.includes(previous)))
    return;
  const allowed = type === "alphanumeric" ? /^[a-zA-Z0-9]+$/ : /^[0-9]+$/;
  if (!allowed.test(input.value)) input.value = previous;
}
