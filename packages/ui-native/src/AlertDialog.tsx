import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Button } from "./Button.tsx";
import { useDefaults } from "./defaults.ts";
import { Dialog } from "./Dialog.tsx";
import { useLabels } from "./labels.ts";

export type AlertDialogTone = "default" | "danger";

export type AlertDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  tone?: AlertDialogTone;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
  onOpenChange?: (open: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
});

export function AlertDialog(props: AlertDialogProps) {
  const defaults = useDefaults("AlertDialog");
  const labels = useLabels();
  const {
    open,
    title,
    description,
    loading = false,
    onConfirm,
    onCancel,
    onOpenChange,
    style,
  } = props;
  const tone = props.tone ?? defaults.tone ?? "default";
  const confirmLabel = props.confirmLabel ?? labels.confirm;
  const cancelLabel = props.cancelLabel ?? labels.cancel;

  const handleCancel = () => {
    if (loading) return;
    onCancel?.();
    onOpenChange?.(false);
  };

  const handleConfirm = () => {
    if (loading) return;
    onConfirm?.();
  };

  return (
    <Dialog
      open={open}
      title={title}
      description={description}
      dismissible={false}
      onClose={handleCancel}
      style={style}
      actions={
        <View style={styles.actions}>
          <Button
            variant="secondary"
            size="md"
            disabled={loading}
            label={cancelLabel}
            onPress={handleCancel}
          />
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            size="md"
            disabled={loading}
            label={confirmLabel}
            onPress={handleConfirm}
          />
        </View>
      }
    />
  );
}
