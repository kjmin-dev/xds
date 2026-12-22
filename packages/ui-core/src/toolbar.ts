export type ToolbarOrientation = "horizontal" | "vertical";

export type ToolbarBaseProps = {
  label: string;
  orientation?: ToolbarOrientation;
};

export const TOOLBAR_PARTS = {
  root: "acme-toolbar",
} as const;

const TOOLBAR_ITEM_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function moveToolbarFocus(
  container: HTMLElement | null,
  event: KeyboardEvent,
  orientation: ToolbarOrientation,
): void {
  if (!container) return;
  const items = Array.from(container.querySelectorAll<HTMLElement>(TOOLBAR_ITEM_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
  if (items.length === 0) return;
  const active = document.activeElement as HTMLElement | null;
  const currentIndex = active ? items.indexOf(active) : -1;
  const nextKey = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
  const prevKey = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";

  let targetIndex = -1;
  if (event.key === nextKey) {
    targetIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
  } else if (event.key === prevKey) {
    targetIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
  } else if (event.key === "Home") {
    targetIndex = 0;
  } else if (event.key === "End") {
    targetIndex = items.length - 1;
  } else {
    return;
  }

  event.preventDefault();
  items[targetIndex]?.focus();
}
