import { check } from "@acme/tokens/icons";
import {
  classes,
  rootAttributes,
  stepDescribedBy,
  type StepsBaseProps,
  validateSteps,
} from "@acme/ui-core";
import { useId } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
export type { StepItem, StepsLayout } from "@acme/ui-core";
export type StepsProps = StepsBaseProps & RootProps & { onChange?: (value: string) => void };
export function Steps(props: StepsProps) {
  const id = useId();
  const defaults = useDefaults("Steps");
  const labels = useLabels();
  const layout = props.layout ?? defaults.layout ?? "horizontal";
  validateSteps(props);
  return (
    <ol
      {...rootAttributes(props)}
      aria-label={props.label}
      className={classes("acme-steps", props.className)}
      style={props.style}
      data-layout={layout}
    >
      {props.steps.map((item, index) => (
        <li
          key={item.value}
          className="acme-steps__item"
          aria-current={props.value === item.value ? "step" : undefined}
          data-current={props.value === item.value || undefined}
          data-completed={item.completed || undefined}
          data-invalid={item.error !== undefined || undefined}
        >
          <span className="acme-steps__indicator" aria-hidden="true">
            {item.error !== undefined ? (
              "!"
            ) : item.completed ? (
              <Icon icon={check} size="sm" />
            ) : (
              index + 1
            )}
          </span>
          <div className="acme-steps__words">
            {props.onChange ? (
              <button
                type="button"
                className="acme-steps__trigger"
                disabled={item.disabled}
                aria-describedby={stepDescribedBy(id, index, item)}
                // oxlint-disable-next-line jsx-a11y/role-supports-aria-props -- marks an errored step trigger so screen readers announce its invalid state on focus
                aria-invalid={item.error !== undefined ? "true" : undefined}
                onClick={() => {
                  if (!item.disabled && props.value !== item.value) props.onChange?.(item.value);
                }}
              >
                {item.label}
              </button>
            ) : (
              <span className="acme-steps__label">{item.label}</span>
            )}
            {item.completed && (
              <span id={`${id}-${index}-status`} className="acme-steps__status">
                {props.completedLabel ?? labels.stepCompleted}
              </span>
            )}
            {item.description && (
              <span id={`${id}-${index}-description`} className="acme-steps__description">
                {item.description}
              </span>
            )}
            {item.error !== undefined && (
              <span id={`${id}-${index}-error`} className="acme-steps__error">
                {item.error}
              </span>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
