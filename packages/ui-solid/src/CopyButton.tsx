import { check, copy } from "@acme/tokens/icons";
import {
  COPY_BUTTON_PARTS,
  type CopyButtonBaseProps,
  classes,
  copyTextToClipboard,
  DEFAULT_COPIED_DURATION_MS,
  rootPart,
} from "@acme/ui-core";
import { createEffect, createSignal, onCleanup } from "solid-js";
import { Button } from "./Button.tsx";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { CopyButtonSize, CopyButtonVariant } from "@acme/ui-core";

export type CopyButtonProps = CopyButtonBaseProps &
  RootProps & {
    onCopy?: (value: string) => void;
  };

const ROOT = rootPart("CopyButton");

export function CopyButton(props: CopyButtonProps) {
  const defaults = useDefaults("CopyButton");
  const labels = useLabels();
  const [copied, setCopied] = createSignal(false);

  const label = () => props.label ?? labels().copy;
  const copiedLabel = () => props.copiedLabel ?? labels().copied;
  const variant = () => props.variant ?? defaults().variant ?? "secondary";
  const size = () => props.size ?? defaults().size ?? "md";
  const duration = () => props.copiedDuration ?? DEFAULT_COPIED_DURATION_MS;

  createEffect(
    () => [copied(), duration()] as const,
    ([isCopied, ms]) => {
      if (!isCopied) return;
      const timer = window.setTimeout(() => setCopied(false), ms);
      onCleanup(() => window.clearTimeout(timer));
    },
  );

  const handlePress = () => {
    if (props.disabled) return;
    void copyTextToClipboard(props.value);
    setCopied(true);
    props.onCopy?.(props.value);
  };

  return (
    <span
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-copied={copied() ? "true" : "false"}
    >
      <Button
        variant={variant()}
        size={size()}
        disabled={props.disabled}
        onPress={handlePress}
        iconStart={copied() ? check : copy}
      >
        {copied() ? copiedLabel() : label()}
      </Button>
      <span class={COPY_BUTTON_PARTS.live} aria-live="polite" role="status">
        {copied() ? copiedLabel() : ""}
      </span>
    </span>
  );
}
