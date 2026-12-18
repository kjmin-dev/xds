import { chevronDown } from "@acme/tokens/icons";
import {
  classes,
  rootAttributes,
  rootPart,
  SPLIT_BUTTON_PARTS,
  type SplitButtonBaseProps,
} from "@acme/ui-core";
import { Button } from "./Button.tsx";
import { useLabels } from "./Labels.tsx";
import { Menu } from "./Menu.tsx";
import type { RootProps } from "./root.ts";

export type { SplitButtonItem, SplitButtonSize, SplitButtonVariant } from "@acme/ui-core";

export type SplitButtonProps = SplitButtonBaseProps &
  RootProps & {
    onPress?: () => void;
    onSelect?: (id: string) => void;
  };

/** Pairs a primary action button with an attached dropdown menu of secondary actions. */
export function SplitButton(props: SplitButtonProps) {
  const {
    label,
    items,
    variant = "secondary",
    size = "md",
    disabled = false,
    menuLabel,
    onPress,
    onSelect,
    className,
    style,
  } = props;
  const labels = useLabels();
  const triggerLabel = menuLabel ?? labels.moreActions;
  const menuItems = items.map((item) => ({
    label: item.label,
    disabled: disabled || item.disabled,
    danger: item.danger,
    onSelect: () => onSelect?.(item.id),
  }));

  return (
    <div
      {...rootAttributes(props)}
      role="group"
      className={classes(rootPart("SplitButton"), SPLIT_BUTTON_PARTS.root, className)}
      style={style}
    >
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        className={SPLIT_BUTTON_PARTS.action}
        onPress={onPress}
      >
        {label}
      </Button>
      <Menu
        label={triggerLabel}
        align="end"
        items={menuItems}
        trigger={
          <Button
            variant={variant}
            size={size}
            disabled={disabled}
            iconStart={chevronDown}
            aria-label={triggerLabel}
            className={SPLIT_BUTTON_PARTS.trigger}
          />
        }
      />
    </div>
  );
}
