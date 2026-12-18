export type ButtonGroupOrientation = "horizontal" | "vertical";

/** ButtonGroup's props in every framework, short of `children`. */
export type ButtonGroupBaseProps = {
  /** Optional accessible group name exposed via `aria-label` on `role="group"`. */
  label?: string;
  /** Direction buttons are laid out. Defaults to `"horizontal"`. */
  orientation?: ButtonGroupOrientation;
  /** Joins inner borders and corner radii into a single connected strip. */
  attached?: boolean;
};

/** Class list for ButtonGroup's root element. */
export function buttonGroupClass(options: {
  orientation?: ButtonGroupOrientation | undefined;
  attached?: boolean | undefined;
}): string {
  const orientation = options.orientation ?? "horizontal";
  const attached = options.attached ?? false;
  return `acme-button-group acme-button-group--${orientation}${attached ? " acme-button-group--attached" : ""}`;
}
