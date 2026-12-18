import { chevronDown } from "@acme/tokens/icons";
import { classes, rootPart, SPLIT_BUTTON_PARTS, type SplitButtonBaseProps } from "@acme/ui-core";
import { Button } from "./Button.tsx";
import { useLabels } from "./Labels.tsx";
import { Menu } from "./Menu.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { SplitButtonItem, SplitButtonSize, SplitButtonVariant } from "@acme/ui-core";

export type SplitButtonProps = SplitButtonBaseProps &
  RootProps & {
    onPress?: () => void;
    onSelect?: (id: string) => void;
  };

const ROOT = rootPart("SplitButton");

/** Pairs a primary action button with an attached dropdown menu of secondary actions. */
export function SplitButton(props: SplitButtonProps) {
  const labels = useLabels();
  const variant = () => props.variant ?? "secondary";
  const size = () => props.size ?? "md";
  const disabled = () => props.disabled ?? false;
  const triggerLabel = () => props.menuLabel ?? labels().moreActions;
  const menuItems = () =>
    props.items.map((item) => ({
      label: item.label,
      disabled: disabled() || item.disabled,
      danger: item.danger,
      onSelect: () => props.onSelect?.(item.id),
    }));

  return (
    <div
      {...rootAttributes(props)}
      role="group"
      class={classes(ROOT, SPLIT_BUTTON_PARTS.root, props.class)}
      style={props.style}
    >
      <Button
        variant={variant()}
        size={size()}
        disabled={disabled()}
        class={SPLIT_BUTTON_PARTS.action}
        onPress={props.onPress}
      >
        {props.label}
      </Button>
      <Menu
        label={triggerLabel()}
        align="end"
        items={menuItems()}
        trigger={
          <Button
            variant={variant()}
            size={size()}
            disabled={disabled()}
            iconStart={chevronDown}
            aria-label={triggerLabel()}
            class={SPLIT_BUTTON_PARTS.trigger}
          />
        }
      />
    </div>
  );
}
