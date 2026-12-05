import { classes, isControlled, type TextFieldBaseProps, textFieldInputType } from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { children, createEffect, createUniqueId, type Element, onSettled, Show } from "solid-js";
import { composeRefs, createControllable, resetWithForm } from "./controllable.ts";
import { keepValue } from "./controlled.ts";
import { type RootProps, rootAttributes } from "./root.ts";

type Field = HTMLInputElement | HTMLTextAreaElement;

export type TextFieldProps = TextFieldBaseProps &
  RootProps & {
    onChange?: (value: string) => void;
    onFocus?: JSX.FocusEventHandler<Field, FocusEvent>;
    onBlur?: JSX.FocusEventHandler<Field, FocusEvent>;
    /** The native input, or the text area of a field of several lines. */
    ref?: JSX.Ref<Field>;
    /**
     * Inside the box, in front of the text: an icon, a unit. It takes the placeholder's color
     * unless it sets its own.
     */
    leading?: Element;
    /** Inside the box, after the text: an icon, a unit, a small button. */
    trailing?: Element;
  };

/**
 * A labelled text field, of one line or several. The label, the description and the error
 * message are tied to the input for assistive technology, and the error is announced when it
 * appears.
 *
 * An invalid field blocks its form from being submitted, so `error` has to be cleared as soon as
 * the person edits the value.
 *
 * Without `value` it keeps its own text, from `defaultValue`.
 */
export function TextField(props: TextFieldProps) {
  const id = createUniqueId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  // Read once: each read of a JSX prop creates its nodes again.
  const leading = children(() => props.leading);
  const trailing = children(() => props.trailing);
  const invalid = () => props.error !== undefined;
  let input!: Field;
  const controlled = () => isControlled(props, "value");
  const defaultValue = () => props.defaultValue ?? "";
  const value = createControllable({
    controlled,
    value: () => props.value ?? "",
    defaultValue,
    onChange: (next) => props.onChange?.(next),
  });
  resetWithForm(() => input, controlled, value.reset);

  onSettled(() => {
    // The value is set as a property, which leaves a text area's caret after the last line,
    // and keyboard focus would then scroll to it. React renders the first value as the text
    // area's own text, with the caret before the first line.
    if (input instanceof HTMLTextAreaElement) input.setSelectionRange(0, 0);
    if (props.autoFocus) input.focus();
  });

  createEffect(
    () => [props.error, props.multiline] as const,
    ([error]) => {
      input?.setCustomValidity(error ?? "");
    },
  );

  // The attributes the input and the text area share. `box` when the input draws the box
  // itself, which it does until something sits inside the box beside the text.
  const shared = (box: boolean) => ({
    id,
    class: box ? "acme-text-field__input acme-text-field__control" : "acme-text-field__input",
    value: value.value(),
    defaultValue: controlled() ? value.value() : defaultValue(),
    placeholder: props.placeholder,
    name: props.name,
    maxlength: props.maxLength,
    inputmode: props.inputMode,
    autocomplete: props.autoComplete,
    required: props.required,
    disabled: props.disabled,
    readonly: props.readOnly,
    "aria-invalid": invalid() ? ("true" as const) : undefined,
    "aria-errormessage": invalid() ? errorId : undefined,
    "aria-describedby": invalid() ? errorId : props.description ? descriptionId : undefined,
    onInput: (event: InputEvent & { currentTarget: Field }) => {
      value.set(event.currentTarget.value);
      // While a composition is open the text belongs to the input method; it ends with
      // compositionend.
      if (!event.isComposing) keepValue(event.currentTarget, value.value);
    },
    onCompositionEnd: (event: CompositionEvent & { currentTarget: HTMLElement }) =>
      keepValue(event.currentTarget as HTMLInputElement, value.value),
    onFocus: (event: FocusEvent & { currentTarget: Field; target: Field }) =>
      props.onFocus?.(event),
    onBlur: (event: FocusEvent & { currentTarget: Field; target: Field }) => props.onBlur?.(event),
  });

  const ref = composeRefs<Field>(
    (element) => (input = element),
    () => props.ref,
  );
  const field = (box: boolean) =>
    props.multiline ? (
      <textarea ref={ref} rows={props.rows ?? 3} {...shared(box)} />
    ) : (
      <input ref={ref} type={textFieldInputType(props.type, props.secure)} {...shared(box)} />
    );

  return (
    <div
      {...rootAttributes(props)}
      class={classes("acme-text-field", props.class)}
      style={props.style}
    >
      <label for={id} class="acme-text-field__label">
        {props.label}
      </label>
      <Show when={leading() != null || trailing() != null} fallback={field(true)}>
        <div class="acme-text-field__control acme-text-field__group">
          <Show when={leading()}>
            {(content) => (
              <span class="acme-text-field__slot acme-text-field__slot--leading">{content()}</span>
            )}
          </Show>
          {field(false)}
          <Show when={trailing()}>
            {(content) => (
              <span class="acme-text-field__slot acme-text-field__slot--trailing">{content()}</span>
            )}
          </Show>
        </div>
      </Show>
      {/* One line under the box: the help or the error at the start edge, the count at the
          end. The error is a live region, so it is announced when it appears. */}
      <div class="acme-text-field__footer">
        <Show when={!invalid() && props.description}>
          <span id={descriptionId} class="acme-text-field__description">
            {props.description}
          </span>
        </Show>
        <span id={errorId} class="acme-text-field__error" aria-live="polite">
          {props.error}
        </span>
        <Show when={props.maxLength !== undefined}>
          <span class="ms-auto shrink-0 text-acme-footnote text-acme-text-secondary tabular-nums">
            {value.value().length}/{props.maxLength}
          </span>
        </Show>
      </div>
    </div>
  );
}
