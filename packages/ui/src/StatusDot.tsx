import {
  classes,
  rootAttributes,
  rootPart,
  STATUS_DOT_PARTS,
  type StatusDotBaseProps,
  statusDotClass,
} from "@acme/ui-core";
import type { RootProps } from "./root.ts";

export type { StatusDotSize, StatusDotTone } from "@acme/ui-core";

export type StatusDotProps = StatusDotBaseProps & RootProps;

/** Compact semantic status indicator dot with optional pulse animation and label. */
export function StatusDot(props: StatusDotProps) {
  const { tone = "neutral", size = "md", pulse = false, label, className, style } = props;
  return (
    <span
      {...rootAttributes(props)}
      className={classes(rootPart("StatusDot"), STATUS_DOT_PARTS.root, className)}
      style={style}
    >
      <span
        className={statusDotClass({ tone, size, pulse })}
        aria-hidden={label ? true : undefined}
      />
      {label && <span className={STATUS_DOT_PARTS.label}>{label}</span>}
    </span>
  );
}
