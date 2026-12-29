import { Slider } from "@acme/ui";
import { send, type View } from "./helpers.tsx";

export const view: View<"Slider"> = ({ props }) =>
  props.range ? (
    <Slider
      label={props.label ?? ""}
      range
      values={[props.values?.start ?? props.min ?? 0, props.values?.end ?? props.max ?? 100]}
      onValuesChange={([start, end]) => props.setValues({ start, end })}
      onValuesChangeEnd={send(props.onValuesChangeEnd)}
      min={props.min}
      max={props.max}
      step={props.step}
      disabled={props.disabled}
      showValue={props.showValue}
    />
  ) : (
    <Slider
      label={props.label ?? ""}
      value={props.value ?? props.min ?? 0}
      onChange={props.setValue}
      onChangeEnd={send(props.onChangeEnd)}
      min={props.min}
      max={props.max}
      step={props.step}
      disabled={props.disabled}
      showValue={props.showValue}
    />
  );
