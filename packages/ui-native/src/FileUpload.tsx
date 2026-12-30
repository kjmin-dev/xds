import { check, fileText, upload, x } from "@acme/tokens/icons";
import { memo, useCallback, useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Platform,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { Button } from "./Button.tsx";
import {
  applyUploadedFiles,
  documentPickerType,
  fileRemoveLabel,
  formatFileSize,
  removeUploadedFile,
  type UploadFile,
} from "./fileUploadHelpers.ts";
import { Icon } from "./Icon.tsx";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { useLatest } from "./motion.ts";
import { ProgressBar } from "./ProgressBar.tsx";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { FieldMessage } from "./TextField.tsx";
import { themed, useColors, useTheme } from "./theme.ts";

export { formatFileSize, type UploadFile, type UploadStatus } from "./fileUploadHelpers.ts";

type DocumentPickerAsset = {
  name: string;
  size?: number;
  mimeType?: string;
  uri: string;
};

type DocumentPickerResult = {
  canceled?: boolean;
  assets?: readonly DocumentPickerAsset[];
};

type DocumentPickerModule = {
  getDocumentAsync: (options?: {
    multiple?: boolean;
    type?: string | string[];
    copyToCacheDirectory?: boolean;
  }) => Promise<DocumentPickerResult>;
};

// Optional peer: Metro lets a module be missing from the bundle when required directly inside a `try`.
let documentPicker: DocumentPickerModule | undefined;
try {
  documentPicker = require("expo-document-picker") as DocumentPickerModule;
} catch {}

type PickOutcome = UploadFile[] | null | undefined;

export type FileUploadProps = {
  /** Always visible label naming the upload field. */
  label: string;
  /** Currently chosen files. */
  files: readonly UploadFile[];
  /** Called with the updated list after files are picked or removed. */
  onFilesChange?: (files: UploadFile[]) => void;
  /** Comma-separated MIME types or file extensions (e.g. `"image/*,.pdf"`). */
  accept?: string;
  /** Allows picking more than one file. Defaults to false. */
  multiple?: boolean;
  /** Maximum number of files kept in the list when `multiple` is true. */
  maxFiles?: number;
  /** Maximum size of a single file in bytes. */
  maxFileSize?: number;
  /** Help shown under the field. Replaced by `error` while there is one. */
  description?: string;
  /** Validation or upload error message. */
  error?: string | undefined;
  disabled?: boolean;
  /** Overrides `browseFiles` from the closest `Labels`. */
  browseLabel?: string;
  /** Overrides `removeItem` from the closest `Labels` for each file's remove button. */
  removeLabel?: string;
  /**
   * Optional custom picker handler, overriding or standing in for `expo-document-picker` when
   * that optional peer is not installed.
   */
  // oxlint-disable-next-line typescript/no-invalid-void-type -- allows sync/async side-effect pickers returning void
  onPick?: () => Promise<PickOutcome> | PickOutcome | void;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Lets a person choose one or more files, inspect their names and sizes, follow their upload, and
 * remove them.
 * Uses `onPick` when provided, falls back to `expo-document-picker` when installed, and
 * degrades cleanly without crashing when neither is available.
 */
export function FileUpload({
  label,
  files,
  onFilesChange,
  accept,
  multiple = false,
  maxFiles,
  maxFileSize,
  description,
  error,
  disabled = false,
  browseLabel,
  removeLabel,
  onPick,
  style,
}: FileUploadProps) {
  const styles = useStyles();
  const labels = useLabels();

  const latestRef = useLatest({
    files,
    onFilesChange,
    onPick,
    accept,
    multiple,
    maxFiles,
    maxFileSize,
    disabled,
  });

  const pickFiles = useCallback(async () => {
    const current = latestRef.current;
    if (current.disabled) return;
    let picked: readonly UploadFile[] | null | undefined;
    if (current.onPick) {
      const outcome = await current.onPick();
      picked = outcome ?? undefined;
    } else if (typeof documentPicker?.getDocumentAsync === "function") {
      const result = await documentPicker.getDocumentAsync({
        multiple: current.multiple,
        type: documentPickerType(current.accept),
        copyToCacheDirectory: false,
      });
      if (!result.canceled && result.assets) {
        picked = result.assets.map((asset) => ({
          name: asset.name,
          ...(asset.size === undefined ? {} : { size: asset.size }),
          ...(asset.mimeType === undefined ? {} : { type: asset.mimeType }),
          uri: asset.uri,
        }));
      }
    }
    if (!picked || picked.length === 0) return;
    // Re-read after awaiting the picker so changes (including disabling) made in the meantime are respected.
    const latest = latestRef.current;
    if (latest.disabled) return;
    const next = applyUploadedFiles(latest.files, picked, {
      multiple: latest.multiple,
      maxFiles: latest.maxFiles,
      maxFileSize: latest.maxFileSize,
      accept: latest.accept,
    });
    if (next) latest.onFilesChange?.(next);
  }, [latestRef]);

  const removeAt = useCallback(
    (index: number) => {
      const current = latestRef.current;
      if (current.disabled) return;
      current.onFilesChange?.(removeUploadedFile(current.files, index));
    },
    [latestRef],
  );

  const handlePress = useCallback(() => {
    pickFiles().catch(() => {});
  }, [pickFiles]);

  return (
    <View aria-label={label} accessibilityHint={error ?? description} style={[styles.field, style]}>
      <Text variant="label" tone={disabled ? "secondary" : "primary"}>
        {label}
      </Text>
      <View style={styles.triggerRow}>
        <Button
          variant="secondary"
          size="md"
          iconStart={upload}
          label={browseLabel ?? labels.browseFiles}
          disabled={disabled}
          onPress={handlePress}
        />
      </View>
      {files.length > 0 && (
        <View role="list" aria-label={label} style={styles.list}>
          {files.map((file, index) => (
            <FileUploadRow
              key={`${file.uri ?? file.name}-${file.size ?? ""}-${index}`}
              file={file}
              index={index}
              disabled={disabled}
              invalid={error !== undefined}
              removeButtonLabel={fileRemoveLabel(labels, file.name, removeLabel)}
              onRemove={removeAt}
            />
          ))}
        </View>
      )}
      <FieldMessage error={error} description={description} />
    </View>
  );
}

type FileUploadRowProps = {
  file: UploadFile;
  index: number;
  disabled: boolean;
  invalid: boolean;
  removeButtonLabel: string;
  onRemove: (index: number) => void;
};

const FileUploadRow = memo(
  ({ file, index, disabled, invalid, removeButtonLabel, onRemove }: FileUploadRowProps) => {
    const styles = useStyles();
    const { border } = useTheme();
    const colors = useColors();
    const labels = useLabels();
    const failure = file.status === "failed" ? (file.error ?? labels.statusError) : undefined;
    const previousFailure = useRef(failure);
    useEffect(() => {
      // Android reads the live region below by itself; iOS has to be told once a file fails.
      if (failure && failure !== previousFailure.current && Platform.OS === "ios") {
        AccessibilityInfo.announceForAccessibility(failure);
      }
      previousFailure.current = failure;
    }, [failure]);
    const iconColor = disabled
      ? colors.textDisabled
      : failure === undefined
        ? colors.textSecondary
        : colors.statusDanger;

    return (
      <View
        role="listitem"
        style={[
          styles.row,
          {
            borderWidth: border.width.thin,
            borderColor: invalid ? colors.fieldBorderInvalid : colors.borderDefault,
            backgroundColor: disabled ? colors.backgroundDisabled : colors.fieldBackground,
          },
        ]}
      >
        <Icon icon={fileText} size="md" color={iconColor} />
        <View style={styles.fileInfo}>
          <Text
            variant="body"
            tone="inherit"
            numberOfLines={1}
            style={{ color: disabled ? colors.textDisabled : colors.fieldText }}
          >
            {file.name}
          </Text>
          {(file.size !== undefined || file.status === "uploaded") && (
            <View style={styles.details}>
              {file.size !== undefined && (
                <Text
                  variant="detail"
                  tone="inherit"
                  numberOfLines={1}
                  style={{ color: disabled ? colors.textDisabled : colors.textSecondary }}
                >
                  {formatFileSize(file.size)}
                </Text>
              )}
              {file.status === "uploaded" && (
                <Icon
                  icon={check}
                  size="sm"
                  color={colors.statusSuccess}
                  label={labels.statusSuccess}
                />
              )}
            </View>
          )}
          {file.status === "uploading" && (
            <ProgressBar label={file.name} value={file.progress} style={styles.progress} />
          )}
          {failure !== undefined && (
            <View aria-live="polite">
              <Text variant="detail" tone="inherit" style={{ color: colors.statusDanger }}>
                {failure}
              </Text>
            </View>
          )}
        </View>
        <IconButton
          variant="ghost"
          size="sm"
          icon={x}
          label={removeButtonLabel}
          disabled={disabled}
          onPress={() => onRemove(index)}
        />
      </View>
    );
  },
);

const useStyles = themed(({ radius, size, space }) => {
  const control = size.touch;
  return StyleSheet.create({
    field: {
      alignSelf: "stretch",
      gap: space[2],
    },
    triggerRow: {
      alignSelf: "flex-start",
    },
    list: {
      alignSelf: "stretch",
      gap: space[2],
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[3],
      minHeight: control.targetMin,
      paddingStart: space[3],
      paddingEnd: space[1],
      paddingVertical: space[1],
      borderRadius: radius.md,
    },
    fileInfo: {
      flex: 1,
      gap: space["0_5"],
    },
    details: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    progress: {
      marginVertical: space[1],
    },
  });
});
