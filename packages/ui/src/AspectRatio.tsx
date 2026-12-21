import {
  ASPECT_RATIO_PARTS,
  type AspectRatioBaseProps,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { ReactNode } from "react";
import { useDefaults } from "./Defaults.tsx";
import type { RootProps } from "./root.ts";

export type { AspectRatioValue } from "@acme/ui-core";

export type AspectRatioProps = AspectRatioBaseProps &
  RootProps & {
    children: ReactNode;
  };

/** Constrains child media or layout content to a semantic aspect ratio. */
export function AspectRatio(props: AspectRatioProps) {
  const defaults = useDefaults("AspectRatio");
  const { children, className, style } = props;
  const ratio = props.ratio ?? defaults.ratio ?? "16:9";

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("AspectRatio"), className)}
      style={style}
      data-ratio={ratio}
    >
      <div className={ASPECT_RATIO_PARTS.content}>{children}</div>
    </div>
  );
}
