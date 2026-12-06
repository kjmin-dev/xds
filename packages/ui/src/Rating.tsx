import { star } from "@acme/tokens/icons";
import {
  classes,
  type RatingBaseProps,
  ratingOptions,
  ratingAtClick,
  ratingTabIndex,
  rootAttributes,
} from "@acme/ui-core";
import * as machine from "@zag-js/rating-group";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useId } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps } from "./root.ts";
export type { RatingSize } from "@acme/ui-core";
export type RatingProps = RatingBaseProps & RootProps & { onChange?: (value: number) => void };
export function Rating(props: RatingProps) {
  const defaults = useDefaults("Rating");
  const id = useId();
  const service = useMachine(machine.machine, {
    id,
    ...ratingOptions(props),
    onValueChange: (details: machine.ValueChangeDetails) => props.onChange?.(details.value),
  });
  const api = machine.connect(service, normalizeProps);
  return (
    <div
      {...api.getRootProps()}
      {...rootAttributes(props)}
      className={classes("acme-rating", props.className)}
      style={props.style}
    >
      <label {...api.getLabelProps()}>{props.label}</label>
      <div {...api.getControlProps()} className="acme-rating__control">
        {api.items.map((index) => (
          <button
            type="button"
            role="radio"
            aria-checked={Math.ceil(api.value) === index}
            key={index}
            {...api.getItemProps({ index })}
            aria-roledescription={undefined}
            disabled={api.getItemState({ index }).disabled}
            tabIndex={ratingTabIndex(api.getItemState({ index }))}
            className="acme-rating__item"
            onClick={(e) => {
              if (!props.readOnly && !props.disabled)
                api.setValue(ratingAtClick(e, index, props.allowHalf ?? false));
            }}
          >
            <Icon icon={star} size={props.size ?? defaults.size ?? "md"} />
            <span className="acme-rating__fill">
              <Icon icon={star} size={props.size ?? defaults.size ?? "md"} filled />
            </span>
          </button>
        ))}
      </div>
      <input {...api.getHiddenInputProps()} />
    </div>
  );
}
