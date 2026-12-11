import { TagInput } from "@acme/ui";
import { fieldError, type View } from "./helpers.tsx";

export const view: View<"TagInput"> = ({ props }) => (
  <TagInput
    label={props.label ?? ""}
    values={props.values ?? []}
    onValuesChange={props.setValues}
    suggestions={props.suggestions}
    placeholder={props.placeholder}
    description={props.description}
    error={fieldError(props)}
    maxTags={props.maxTags}
    allowDuplicates={props.allowDuplicates}
    disabled={props.disabled}
    size={props.size}
    removeLabel={props.removeLabel}
  />
);
