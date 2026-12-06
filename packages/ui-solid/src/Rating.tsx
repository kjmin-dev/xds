import { star } from "@acme/tokens/icons";
import {
  classes,
  type RatingBaseProps,
  ratingOptions,
  ratingAtClick,
  ratingTabIndex,
} from "@acme/ui-core";
import * as machine from "@zag-js/rating-group";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, For } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
export type { RatingSize } from "@acme/ui-core";
export type RatingProps = RatingBaseProps & RootProps & { onChange?: (value: number) => void };
export function Rating(props: RatingProps) {
  const defaults = useDefaults("Rating");
  const id = createUniqueId();
  const service = useMachine(machine.machine, () => ({
    id,
    ...ratingOptions(props),
    onValueChange: (details: machine.ValueChangeDetails) => props.onChange?.(details.value),
  }));
  const api = createMemo(() => machine.connect(service, normalizeProps));
  return (
    <div
      {...api().getRootProps()}
      {...rootAttributes(props)}
      class={classes("acme-rating", props.class)}
      style={props.style}
    >
      <label {...api().getLabelProps()}>{props.label}</label>
      <div {...api().getControlProps()} class="acme-rating__control">
        <For each={api().items}>
          {(index) => (
            <button
              type="button"
              role="radio"
              aria-checked={Math.ceil(api().value) === index ? "true" : "false"}
              {...api().getItemProps({ index })}
              aria-roledescription={undefined}
              disabled={api().getItemState({ index }).disabled}
              tabindex={ratingTabIndex(api().getItemState({ index }))}
              class="acme-rating__item"
              onClick={(e) => {
                if (!props.readOnly && !props.disabled)
                  api().setValue(ratingAtClick(e, index, props.allowHalf ?? false));
              }}
            >
              <Icon icon={star} size={props.size ?? defaults().size ?? "md"} />
              <span class="acme-rating__fill">
                <Icon icon={star} size={props.size ?? defaults().size ?? "md"} filled />
              </span>
            </button>
          )}
        </For>
      </div>
      <input {...api().getHiddenInputProps()} />
    </div>
  );
}
