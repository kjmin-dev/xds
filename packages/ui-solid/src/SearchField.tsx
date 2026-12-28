import { circleX, search } from "@acme/tokens/icons";
import {
  classes,
  isCompositionKey,
  isControlled,
  rootPart,
  type SearchFieldBaseProps,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { composeRefs, createControllable, resetWithForm } from "./controllable.ts";
import { keepValue } from "./controlled.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type SearchFieldProps = SearchFieldBaseProps &
  RootProps & {
    onChange?: (value: string) => void;
    onFocus?: JSX.FocusEventHandler<HTMLInputElement, FocusEvent>;
    onBlur?: JSX.FocusEventHandler<HTMLInputElement, FocusEvent>;
    /** The native input. */
    ref?: JSX.Ref<HTMLInputElement>;
    /** Called with the query on Enter, or on the search key of a software keyboard. */
    onSubmit?: (value: string) => void;
  };

const ROOT = rootPart("SearchField");

/**
 * A text field for a query: TextField's box as a pill, with a search icon in front and, while
 * there is a value, a control that clears it. Escape clears too.
 *
 * Use it to filter or search what is on the screen. For a value that is saved with a form,
 * use a TextField, which has a visible label.
 *
 * Without `value` it keeps its own query, from `defaultValue`. A read-only one has no control
 * that clears it, and Escape leaves it as it is.
 */
export function SearchField(props: SearchFieldProps) {
  const labels = useLabels();
  let input!: HTMLInputElement;
  const controlled = () => isControlled(props, "value");
  const defaultValue = () => props.defaultValue ?? "";
  const value = createControllable({
    controlled,
    value: () => props.value ?? "",
    defaultValue,
    onChange: (next) => props.onChange?.(next),
  });
  resetWithForm(() => input, controlled, value.reset);
  const clearable = () => value.value() !== "" && !props.disabled && !props.readOnly;
  return (
    // TextField's block, which draws the box, and its own root part beside it.
    <div
      {...rootAttributes(props)}
      class={classes("acme-text-field", ROOT, props.class)}
      style={props.style}
    >
      <div class="acme-text-field__control acme-text-field__control--pill acme-text-field__group">
        <span class="acme-text-field__slot acme-text-field__slot--leading">
          <Icon icon={search} size="sm" />
        </span>
        <input
          ref={composeRefs(
            (element) => (input = element),
            () => props.ref,
          )}
          type="text"
          role="searchbox"
          class="acme-text-field__input"
          aria-label={props.label}
          enterkeyhint="search"
          placeholder={props.placeholder}
          value={value.value()}
          defaultValue={controlled() ? value.value() : defaultValue()}
          name={props.name}
          disabled={props.disabled}
          readonly={props.readOnly}
          // Escape clears only while there is something to clear; an empty field lets Escape
          // through to whatever it sits in, such as a dialog.
          data-uses-escape={clearable() ? "" : undefined}
          onInput={(event) => {
            value.set(event.currentTarget.value);
            if (!event.isComposing) keepValue(event.currentTarget, value.value);
          }}
          onCompositionEnd={(event) => keepValue(event.currentTarget, value.value)}
          onFocus={(event) => props.onFocus?.(event)}
          onBlur={(event) => props.onBlur?.(event)}
          onKeyDown={(event) => {
            // While a composition is open, Enter and Escape belong to the input method.
            if (isCompositionKey(event)) return;
            if (event.key === "Enter" && props.onSubmit) {
              event.preventDefault();
              props.onSubmit(value.value());
            }
            if (event.key === "Escape" && clearable()) {
              event.stopPropagation();
              value.set("");
            }
          }}
        />
        <Show when={clearable()}>
          <span class="acme-text-field__slot acme-text-field__slot--trailing">
            <button
              type="button"
              aria-label={props.clearLabel ?? labels().clear}
              onClick={() => {
                value.set("");
                // The control is about to disappear, and focus would be lost with it.
                input.focus();
              }}
              class="-me-1 flex size-acme-target-min cursor-pointer items-center justify-center rounded-acme-full hover:text-acme-field-text focus-visible:outline-(length:--acme-focus-width) focus-visible:outline-acme-border-focus focus-visible:outline-solid"
            >
              <Icon icon={circleX} size="sm" />
            </button>
          </span>
        </Show>
      </div>
    </div>
  );
}
