import { check, copy } from "@acme/tokens/icons";
import {
  COPY_BUTTON_PARTS,
  type CopyButtonBaseProps,
  classes,
  copyTextToClipboard,
  DEFAULT_COPIED_DURATION_MS,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useEffect, useState } from "react";
import { Button } from "./Button.tsx";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { CopyButtonSize, CopyButtonVariant } from "@acme/ui-core";

export type CopyButtonProps = CopyButtonBaseProps &
  RootProps & {
    onCopy?: (value: string) => void;
  };

/** Copies a string value to the clipboard and announces completion to screen readers. */
export function CopyButton(props: CopyButtonProps) {
  const defaults = useDefaults("CopyButton");
  const labels = useLabels();
  const {
    value,
    disabled = false,
    copiedDuration = DEFAULT_COPIED_DURATION_MS,
    onCopy,
    className,
    style,
  } = props;
  const label = props.label ?? labels.copy;
  const copiedLabel = props.copiedLabel ?? labels.copied;
  const variant = props.variant ?? defaults.variant ?? "secondary";
  const size = props.size ?? defaults.size ?? "md";

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), copiedDuration);
    return () => window.clearTimeout(timer);
  }, [copied, copiedDuration]);

  const handleClick = () => {
    if (disabled) return;
    void copyTextToClipboard(value);
    setCopied(true);
    onCopy?.(value);
  };

  return (
    <span
      {...rootAttributes(props)}
      className={classes(rootPart("CopyButton"), className)}
      style={style}
      data-copied={copied ? "true" : "false"}
    >
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        onPress={handleClick}
        iconStart={copied ? check : copy}
      >
        {copied ? copiedLabel : label}
      </Button>
      <span className={COPY_BUTTON_PARTS.live} aria-live="polite" role="status">
        {copied ? copiedLabel : ""}
      </span>
    </span>
  );
}
