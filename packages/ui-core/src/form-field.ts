export type FormFieldBaseProps = {
  label: string;
  description?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  htmlFor?: string;
};

export const FORM_FIELD_PARTS = {
  root: "acme-form-field",
  label: "acme-form-field__label",
  required: "acme-form-field__required",
  control: "acme-form-field__control",
  description: "acme-form-field__description",
  error: "acme-form-field__error",
} as const;

/** What a FormField tells its control's reader, beyond the look. */
export type FormControlLink = {
  /** The `id` of the control, where the app gives one. */
  htmlFor: string | undefined;
  /** The `id` of the label, which names a control that nothing else does. */
  labelledBy: string;
  /** The `id` of the help or the error under the control. */
  describedBy: string | undefined;
  required: boolean;
  invalid: boolean;
};

const CONTROLS =
  "input:not([type=hidden]), select, textarea, button, [contenteditable=true], [role=combobox], [role=radiogroup], [role=group], [role=slider]";
/** What `aria-required` and `aria-invalid` are for: a button has neither. */
const ENTRIES =
  "input:not([type=range], [type=button], [type=submit], [type=reset]), select, textarea, [role=combobox], [role=radiogroup], [role=textbox], [role=spinbutton]";

/**
 * Ties the control in a FormField to what is written around it: the label names it when nothing
 * else does, the help or the error describes it beside what it says itself, and it is told to be
 * required or invalid. The control is the app's own, drawn by whatever it likes, so this works on
 * its element and keeps to what it adds: a control drawn later, or one that writes its own
 * description again, is tied again. Returns the function that takes it all back.
 */
export function linkFormControl(field: HTMLElement | null, link: FormControlLink): () => void {
  const label = field?.querySelector("label");
  const room = label?.nextElementSibling;
  if (!label || !room) return () => {};
  let control: Element | undefined;
  let undo: (() => void)[] = [];

  const set = (element: Element, name: string, value: string) => {
    if (element.hasAttribute(name)) return;
    element.setAttribute(name, value);
    undo.push(() => {
      if (element.getAttribute(name) === value) element.removeAttribute(name);
    });
  };
  const release = () => {
    for (const step of undo) step();
    undo = [];
    control = undefined;
  };
  const apply = () => {
    const found =
      (link.htmlFor === undefined ? null : document.getElementById(link.htmlFor)) ??
      room.querySelector(CONTROLS) ??
      undefined;
    if (found !== control) release();
    control = found;
    if (!found) return;
    const named =
      found.hasAttribute("aria-label") ||
      found.hasAttribute("aria-labelledby") ||
      ((found as HTMLInputElement).labels?.length ?? 0) > 0 ||
      // A button says what it does in its own words.
      (found.matches("button") && found.textContent.trim() !== "");
    if (!named) set(found, "aria-labelledby", link.labelledBy);
    if (link.describedBy !== undefined) {
      const ids = found.getAttribute("aria-describedby")?.split(/\s+/).filter(Boolean) ?? [];
      const own = link.describedBy;
      if (!ids.includes(own)) {
        found.setAttribute("aria-describedby", [...ids, own].join(" "));
        undo.push(() => {
          const left = (found.getAttribute("aria-describedby") ?? "")
            .split(/\s+/)
            .filter((id) => id !== "" && id !== own);
          if (left.length > 0) found.setAttribute("aria-describedby", left.join(" "));
          else found.removeAttribute("aria-describedby");
        });
      }
    }
    if (!found.matches(ENTRIES)) return;
    if (link.required && !(found as HTMLInputElement).required) set(found, "aria-required", "true");
    if (link.invalid) set(found, "aria-invalid", "true");
  };
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(room, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-describedby", "id"],
  });
  return () => {
    observer.disconnect();
    release();
  };
}
