import { circleX, search } from "@acme/tokens/icons";
import {
  classes,
  isCompositionKey,
  isControlled,
  rootAttributes,
  rootPart,
  type SearchFieldBaseProps,
} from "@acme/ui-core";
import { type FocusEvent, type Ref, useRef } from "react";
import { composeRefs, useControllable, useFormReset } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type SearchFieldProps = SearchFieldBaseProps &
  RootProps & {
    onChange?: (value: string) => void;
    onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
    onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
    /** The native input. */
    ref?: Ref<HTMLInputElement>;
    /** Called with the query on Enter, or on the search key of a software keyboard. */
    onSubmit?: (value: string) => void;
  };

/**
 * A text field for a query: TextField's box as a pill, with a search icon in front and, while
 * there is a value, a control that clears it. Escape clears too.
 *
 * Use it to filter or search what is on the screen. For a value that is saved with a form,
 * use a TextField, which has a visible label.
 *
 * Without `value` it keeps its own query, from `defaultValue`, and a reset of its form puts that
 * back. A read-only field has no control to clear it, and Escape leaves it as it is.
 */
export function SearchField(props: SearchFieldProps) {
  const {
    value: given,
    defaultValue = "",
    onChange,
    onSubmit,
    onFocus,
    onBlur,
    ref,
    label,
    placeholder,
    name,
    disabled = false,
    readOnly = false,
    clearLabel,
    className,
    style,
  } = props;
  const labels = useLabels();
  const controlled = isControlled(props, "value");
  const [current, setValue, reset] = useControllable(controlled, given, defaultValue, onChange);
  // Given as `undefined`, the value holds the field empty: React leaves an input whose value is
  // `undefined` to the browser.
  const value = current ?? "";
  const input = useRef<HTMLInputElement>(null);
  useFormReset(input, controlled, reset);
  const clearable = value !== "" && !disabled && !readOnly;
  return (
    // A TextField's root, drawn by its stylesheet, with a root part of its own.
    <div
      {...rootAttributes(props)}
      className={classes("acme-text-field", rootPart("SearchField"), className)}
      style={style}
    >
      <div className="acme-text-field__control acme-text-field__control--pill acme-text-field__group">
        <span className="acme-text-field__slot acme-text-field__slot--leading">
          <Icon icon={search} size="sm" />
        </span>
        <input
          ref={composeRefs(input, ref)}
          type="text"
          role="searchbox"
          className="acme-text-field__input"
          aria-label={label}
          enterKeyHint="search"
          placeholder={placeholder}
          value={value}
          name={name}
          disabled={disabled}
          readOnly={readOnly}
          // Escape clears only while there is something to clear; an empty field lets Escape
          // through to whatever it sits in, such as a dialog.
          data-uses-escape={clearable ? "" : undefined}
          onChange={(event) => setValue(event.currentTarget.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={(event) => {
            // While a composition is open, Enter and Escape belong to the input method.
            if (isCompositionKey(event.nativeEvent)) return;
            if (event.key === "Enter" && onSubmit) {
              event.preventDefault();
              onSubmit(value);
            }
            if (event.key === "Escape" && clearable) {
              event.stopPropagation();
              setValue("");
            }
          }}
        />
        {clearable && (
          <span className="acme-text-field__slot acme-text-field__slot--trailing">
            <button
              type="button"
              aria-label={clearLabel ?? labels.clear}
              onClick={() => {
                setValue("");
                // The control is about to disappear, and focus would be lost with it.
                input.current?.focus();
              }}
              className="-me-1 flex size-acme-target-min cursor-pointer items-center justify-center rounded-acme-full hover:text-acme-field-text focus-visible:outline-(length:--acme-focus-width) focus-visible:outline-acme-border-focus focus-visible:outline-solid"
            >
              <Icon icon={circleX} size="sm" />
            </button>
          </span>
        )}
      </div>
    </div>
  );
}
