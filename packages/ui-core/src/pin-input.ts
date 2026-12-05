import type * as pinInput from "@zag-js/pin-input";
import type { ComponentLabels } from "./labels.ts";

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
    type: props.type ?? "numeric",
    mask: props.mask,
    otp: props.otp ?? true,
    disabled: props.disabled,
    invalid: props.error !== undefined,
    name: props.name,
    translations: {
      inputLabel: (index, length) =>
        (props.digitLabel ?? labels.pinDigit)
          .replaceAll("{index}", String(index + 1))
          .replaceAll("{length}", String(length)),
    },
  };
}

/** Cell deletion keeps later positions stable; the machine's default compacts them. */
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
  setValueAtIndex: (index: number, value: string) => void,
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
  setValueAtIndex(target, "");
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
