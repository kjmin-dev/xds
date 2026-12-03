import { cloneElement, type ReactElement, type ReactNode, useState } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { BottomSheet } from "./BottomSheet.tsx";
import { MenuOpen, themed } from "./theme.ts";

export type PopoverProps = {
  /**
   * The control that opens it, usually a Button or an IconButton. The popover takes over its
   * `onPress`; a Button or an IconButton also tells a screen reader whether it is open.
   */
  trigger: ReactElement<{ onPress?: (() => void) | undefined }>;
  /** Names it. It is the title of the sheet it is in. */
  title: string;
  /** What it holds: a few lines of text, a short form, actions. */
  children?: ReactNode;
  /**
   * The side of the trigger it opens on, where it is a surface beside the trigger. Here it is a
   * sheet across the bottom of the screen, so this changes nothing.
   */
  placement?: "bottom" | "top";
  /** What a screen reader says for the area outside the sheet: `close` of `Labels`. */
  closeLabel?: string;
  /**
   * Whether it is open. Given at all, even as `undefined`, the app keeps it and changes it in
   * `onOpenChange`; otherwise the popover keeps its own, from `defaultOpen`.
   */
  open?: boolean;
  /** Whether it starts open when it keeps its own. */
  defaultOpen?: boolean;
  /** Called with whether it is open, as it opens and closes. */
  onOpenChange?: (open: boolean) => void;
  /** Put on the sheet, as BottomSheet takes it. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Details or a short task that do not need the whole screen. On the web and the desktop it is a
 * surface beside the control that opens it; on a touch screen it is a bottom sheet titled with
 * `title`, since a surface beside a control leaves too little room for a finger and the keyboard
 * hides it as soon as a field in it takes the focus. A tap outside, a drag down or the back
 * button closes it.
 */
export function Popover(props: PopoverProps) {
  const { trigger, title, children, closeLabel, defaultOpen = false, onOpenChange, style } = props;
  const styles = useStyles();
  const [own, setOwn] = useState(defaultOpen);
  const controlled = "open" in props;
  const open = controlled ? props.open === true : own;
  const change = (next: boolean) => {
    if (!controlled) setOwn(next);
    onOpenChange?.(next);
  };
  const pressTrigger = trigger.props.onPress;
  return (
    <>
      <MenuOpen value={open}>
        {cloneElement(trigger, {
          onPress: () => {
            pressTrigger?.();
            change(true);
          },
        })}
      </MenuOpen>
      <BottomSheet
        open={open}
        onClose={() => change(false)}
        title={title}
        closeLabel={closeLabel}
        style={style}
      >
        {children != null && <View style={styles.body}>{children}</View>}
      </BottomSheet>
    </>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    body: { gap: space[3] },
  }),
);
