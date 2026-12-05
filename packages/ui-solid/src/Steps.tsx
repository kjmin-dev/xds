import { classes, stepDescribedBy, stepsMachineProps, type StepsBaseProps } from "@acme/ui-core";
import { normalizeProps, useMachine } from "@zag-js/solid";
import * as steps from "@zag-js/steps";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
export type { StepItem, StepsLayout } from "@acme/ui-core";
export type StepsProps = StepsBaseProps & RootProps & { onChange?: (value: string) => void };
export function Steps(props: StepsProps) {
  const defaults = useDefaults("Steps");
  const labels = useLabels();
  const layout = () => props.layout ?? defaults().layout ?? "horizontal";
  const id = createUniqueId();
  const service = useMachine(steps.machine, () => ({
    ...stepsMachineProps(props, layout()),
    id,
    onValueChange: (details) => {
      if (details.value !== null && details.value !== steps.COMPLETE)
        props.onChange?.(details.value);
    },
  }));
  const api = createMemo(() => steps.connect(service, normalizeProps));
  return (
    <ol
      {...rootAttributes(props)}
      aria-label={props.label}
      class={classes("acme-steps", props.class)}
      style={props.style}
      data-layout={layout()}
    >
      <For each={props.steps}>
        {(item, index) => (
          <li
            class="acme-steps__item"
            aria-current={props.value === item.value ? "step" : undefined}
            data-current={props.value === item.value || undefined}
            data-completed={item.completed || undefined}
            data-invalid={item.error !== undefined || undefined}
          >
            <span class="acme-steps__indicator" aria-hidden="true">
              {item.error !== undefined ? (
                "!"
              ) : item.completed ? (
                <Icon name="check" size="sm" />
              ) : (
                index() + 1
              )}
            </span>
            <div class="acme-steps__words">
              <Show
                when={props.onChange}
                fallback={<span class="acme-steps__label">{item.label}</span>}
              >
                <button
                  type="button"
                  class="acme-steps__trigger"
                  disabled={item.disabled}
                  aria-describedby={stepDescribedBy(id, index(), item)}
                  // oxlint-disable-next-line jsx-a11y/role-supports-aria-props -- marks an errored step trigger so screen readers announce its invalid state on focus
                  aria-invalid={item.error !== undefined ? "true" : undefined}
                  onClick={() => api().setValue(item.value)}
                >
                  {item.label}
                </button>
              </Show>
              <Show when={item.completed}>
                <span id={`${id}-${index()}-status`} class="acme-steps__status">
                  {props.completedLabel ?? labels().stepCompleted}
                </span>
              </Show>
              <Show when={item.description}>
                <span id={`${id}-${index()}-description`} class="acme-steps__description">
                  {item.description}
                </span>
              </Show>
              <Show when={item.error !== undefined}>
                <span id={`${id}-${index()}-error`} class="acme-steps__error">
                  {item.error}
                </span>
              </Show>
            </div>
          </li>
        )}
      </For>
    </ol>
  );
}
