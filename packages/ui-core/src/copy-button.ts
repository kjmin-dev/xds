export type CopyButtonVariant = "secondary" | "ghost";
export type CopyButtonSize = "sm" | "md";

export type CopyButtonBaseProps = {
  value: string;
  label?: string;
  copiedLabel?: string;
  variant?: CopyButtonVariant;
  size?: CopyButtonSize;
  disabled?: boolean;
  copiedDuration?: number;
};

export const COPY_BUTTON_PARTS = {
  root: "acme-copy-button",
  live: "acme-copy-button__live",
} as const;

export const DEFAULT_COPIED_DURATION_MS = 2000;

/**
 * Copies `value` to the clipboard using `navigator.clipboard.writeText`, falling back to a
 * temporary textarea in restricted contexts so interactive controls and tests never reject.
 */
export async function copyTextToClipboard(value: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }
  if (typeof document !== "undefined") {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
      return true;
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
  return false;
}
