export type ToolbarOrientation = "horizontal" | "vertical";

export type ToolbarBaseProps = {
  label: string;
  orientation?: ToolbarOrientation;
};

export const TOOLBAR_PARTS = {
  root: "acme-toolbar",
} as const;

const CONTROLS =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]';

/** The input types whose text has a caret that the arrow keys move. */
const CARET = new Set(["text", "search", "url", "tel", "password"]);
/** The input types that are pressed, and so use no arrow key a toolbar would take from them. */
const PRESSED = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "reset",
  "submit",
]);

type Key = Pick<KeyboardEvent, "key" | "shiftKey">;

/** Whether the control itself uses the key, so that the toolbar must not take it. */
function usesKey(control: HTMLElement, { key, shiftKey }: Key): boolean {
  const along = key === "ArrowLeft" || key === "ArrowRight";
  if (control.isContentEditable) return true;
  if (control instanceof HTMLSelectElement || control.getAttribute("role") === "combobox")
    if (!along) return true;
  // A slider is moved by every one of the keys.
  if (control.getAttribute("role") === "slider") return true;
  const area = control instanceof HTMLTextAreaElement;
  if (!area && !(control instanceof HTMLInputElement)) return false;
  if (!area && PRESSED.has(control.type)) return false;
  // A number, a date or a range changes with the arrow keys, and has no caret to ask for.
  if (!area && !CARET.has(control.type)) return true;
  if (!along) return area || key === "Home" || key === "End";
  const { selectionStart: start, selectionEnd: end, value } = control;
  if (shiftKey || start !== end) return true;
  // The caret is at the end the key moves it to, so the key does nothing in the field: it goes on
  // to the next control, or a person at the keyboard could not reach the rest of the toolbar.
  const back = (key === "ArrowLeft") === (getComputedStyle(control).direction !== "rtl");
  return back ? start !== 0 : end !== value.length;
}

/**
 * Makes the controls a toolbar holds one stop of the Tab key, the one focused last, and moves
 * between them with the arrow keys, Home and End. It returns what gives the controls their own
 * tab stops back.
 *
 * It works on the page and not on the components, so any control can be put in a toolbar without
 * knowing of it: it finds what can take the focus, sets its `tabindex`, and looks again as
 * controls come, go, or are disabled.
 */
export function manageToolbar(toolbar: HTMLElement, orientation: ToolbarOrientation): () => void {
  // The tabindex each control has of its own, which is what its component last gave it.
  const own = new Map<HTMLElement, string | null>();
  let stop: HTMLElement | undefined;
  let at = 0;

  const tabbable = (control: HTMLElement) =>
    (own.has(control) ? own.get(control) : control.getAttribute("tabindex")) !== "-1";

  // A component takes a control out of the tab order either because the keyboard has another way
  // to it (a number field's steppers) or because it is one of a group that has one tab stop (a
  // ToggleGroup's items). The toolbar moves through the second, beside the one that has the stop.
  const inGroup = (control: HTMLElement) =>
    [...(control.parentElement?.children ?? [])].some(
      (sibling) =>
        sibling !== control &&
        sibling instanceof HTMLElement &&
        sibling.tagName === control.tagName &&
        tabbable(sibling),
    );

  const enabled = (control: HTMLElement) =>
    !control.matches(':disabled, [aria-disabled="true"]') &&
    !control.closest('[inert], [aria-hidden="true"]') &&
    control.checkVisibility({ visibilityProperty: true });

  const controls = () =>
    [...toolbar.querySelectorAll<HTMLElement>(CONTROLS)].filter(
      (control) => tabbable(control) || inGroup(control),
    );

  const sync = () => {
    const all = controls();
    const list = all.filter(enabled);
    // One that has gone or is disabled hands the stop to the control now in its place.
    if (!stop || !list.includes(stop)) stop = list[Math.min(at, list.length - 1)];
    at = stop ? list.indexOf(stop) : 0;
    for (const control of all) {
      if (!own.has(control)) own.set(control, control.getAttribute("tabindex"));
      const value = control === stop ? "0" : "-1";
      if (control.getAttribute("tabindex") !== value) control.setAttribute("tabindex", value);
    }
    for (const control of own.keys()) if (!toolbar.contains(control)) own.delete(control);
    // What this wrote is not what a component wrote.
    observer.takeRecords();
    return list;
  };

  const take = (records: readonly MutationRecord[]) => {
    for (const { type, attributeName, target } of records) {
      if (type === "attributes" && attributeName === "tabindex" && target instanceof HTMLElement)
        own.set(target, target.getAttribute("tabindex"));
    }
  };
  const observer = new MutationObserver((records) => {
    take(records);
    sync();
  });

  const onFocus = (event: FocusEvent) => {
    take(observer.takeRecords());
    if (event.target instanceof HTMLElement && controls().includes(event.target))
      stop = event.target;
    sync();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const { key, target } = event;
    const rtl = getComputedStyle(toolbar).direction === "rtl";
    const [next, previous] =
      orientation === "vertical"
        ? ["ArrowDown", "ArrowUp"]
        : rtl
          ? ["ArrowLeft", "ArrowRight"]
          : ["ArrowRight", "ArrowLeft"];
    if (key !== next && key !== previous && key !== "Home" && key !== "End") return;
    if (!(target instanceof HTMLElement) || usesKey(target, event)) return;
    take(observer.takeRecords());
    const list = sync();
    const index = list.indexOf(target);
    if (index < 0) return;
    const count = list.length;
    const to =
      key === "Home"
        ? 0
        : key === "End"
          ? count - 1
          : (index + (key === next ? 1 : -1) + count) % count;
    event.preventDefault();
    // Before the control's own handler: a group inside moves among its own items only.
    event.stopPropagation();
    list[to]?.focus();
  };

  observer.observe(toolbar, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["tabindex", "disabled", "aria-disabled", "hidden", "inert", "class"],
  });
  toolbar.addEventListener("focusin", onFocus);
  toolbar.addEventListener("keydown", onKeyDown, { capture: true });
  sync();
  return () => {
    observer.disconnect();
    toolbar.removeEventListener("focusin", onFocus);
    toolbar.removeEventListener("keydown", onKeyDown, { capture: true });
    for (const [control, value] of own) {
      if (value === null) control.removeAttribute("tabindex");
      else control.setAttribute("tabindex", value);
    }
  };
}
