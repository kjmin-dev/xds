/**
 * Says that something was copied for a while, and then no more. Copying again starts the while
 * over, so that a second press is confirmed for as long as the first.
 */
export function copyConfirmation(show: (copied: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => clearTimeout(timer);
  return {
    copied(duration: number) {
      stop();
      show(true);
      timer = setTimeout(() => show(false), duration);
    },
    /** For when the button is gone. */
    stop,
  };
}

/** What a copy button shows: its own label and icon, or that the value was copied. */
export function copyFace<Icon>(
  copied: boolean,
  own: { label: string; icon: Icon },
  done: { label: string; icon: Icon },
): { label: string; icon: Icon } {
  return copied ? done : own;
}
