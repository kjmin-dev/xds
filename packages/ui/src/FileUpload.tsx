import { check, fileText, upload, x } from "@acme/tokens/icons";
import {
  addedUploadFiles,
  classes,
  FILE_UPLOAD_PARTS as PARTS,
  type FileUploadBaseProps,
  fileRemoveLabel,
  fileUploadMachineProps,
  formatFileSize,
  isControlled,
  mergeUploadedFiles,
  onFormReset,
  removeUploadedFile,
  rootAttributes,
  sameUploadedFiles,
  syncFileUploadInput,
  type UploadFile,
} from "@acme/ui-core";
import * as fileUpload from "@zag-js/file-upload";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef } from "react";
import { useControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { ProgressBar } from "./ProgressBar.tsx";
import type { RootProps } from "./root.ts";

export type { UploadFile, UploadStatus } from "@acme/ui-core";

export type FileUploadProps = FileUploadBaseProps &
  RootProps & {
    onFilesChange?: (files: UploadFile[]) => void;
  };

/**
 * Lets a person drag and drop files or open the system file picker, inspect chosen files with
 * their sizes, and remove them.
 */
export function FileUpload(props: FileUploadProps) {
  const {
    label,
    files: given,
    defaultFiles,
    accept,
    multiple = false,
    maxFiles,
    maxFileSize,
    description,
    error,
    disabled = false,
    name,
    browseLabel,
    dropLabel,
    removeLabel,
    onFilesChange,
    className,
    style,
  } = props;
  const labels = useLabels();
  const controlled = isControlled(props, "files");
  const [files, setFiles, reset] = useControllable<readonly UploadFile[]>(
    controlled,
    given ?? [],
    defaultFiles ?? [],
    (next) => onFilesChange?.([...next]),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef({ controlled, reset, files });
  useLayoutEffect(() => {
    latestRef.current = { controlled, reset, files };
  });
  useEffect(() => {
    syncFileUploadInput(rootRef.current, files);
  }, [files]);
  useEffect(
    () =>
      onFormReset(rootRef.current, () => {
        if (!latestRef.current.controlled) {
          latestRef.current.reset();
        } else {
          syncFileUploadInput(rootRef.current, latestRef.current.files);
        }
      }),
    [],
  );
  const nativeFiles = useMemo(
    () => files.flatMap((entry) => (entry.file ? [entry.file] : [])),
    [files],
  );
  const id = useId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = error !== undefined;
  const service = useMachine(fileUpload.machine, {
    id,
    ...fileUploadMachineProps(
      { accept, multiple, maxFiles, maxFileSize, disabled, invalid, name, dropLabel, removeLabel },
      labels,
    ),
    acceptedFiles: nativeFiles,
    onFileAccept: (details) => {
      const incoming = addedUploadFiles(details);
      if (incoming.length === 0) return;
      const next = mergeUploadedFiles(files, incoming, { multiple, maxFiles, maxFileSize, accept });
      if (!sameUploadedFiles(files, next)) {
        setFiles(next);
      } else {
        syncFileUploadInput(rootRef.current, next);
      }
    },
    onFileReject: () => {
      syncFileUploadInput(rootRef.current, latestRef.current.files);
    },
  });
  const api = fileUpload.connect(service, normalizeProps);
  const {
    role: _dropRole,
    tabIndex: _dropTabIndex,
    "aria-label": _dropAriaLabel,
    ...dropzoneProps
  } = api.getDropzoneProps();
  const labelProps = api.getLabelProps();
  const describedBy = invalid ? errorId : description ? descriptionId : undefined;

  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-file-upload", className),
        style,
      })}
      ref={rootRef}
      role="group"
      aria-labelledby={labelProps.id}
    >
      <label {...labelProps} className={PARTS.label}>
        {label}
      </label>
      <div {...dropzoneProps} className={PARTS.dropzone}>
        <Icon icon={upload} size="lg" className={PARTS.dropIcon} />
        <span className={PARTS.dropText}>{dropLabel ?? labels.dropFiles}</span>
        <button
          {...api.getTriggerProps()}
          type="button"
          aria-describedby={describedBy}
          className={PARTS.trigger}
        >
          {browseLabel ?? labels.browseFiles}
        </button>
        <input {...api.getHiddenInputProps()} />
      </div>
      {files.length > 0 && (
        <ul className={PARTS.list}>
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size ?? "na"}-${index}`}
              className={PARTS.item}
              data-status={file.status}
            >
              <Icon icon={fileText} size="sm" className={PARTS.itemIcon} />
              <div className={PARTS.itemBody}>
                <div className={PARTS.itemInfo}>
                  <span className={PARTS.itemName}>{file.name}</span>
                  {file.size !== undefined && (
                    <span className={PARTS.itemSize}>{formatFileSize(file.size)}</span>
                  )}
                  {file.status === "uploaded" && (
                    <Icon
                      icon={check}
                      size="sm"
                      label={labels.statusSuccess}
                      className={PARTS.itemDone}
                    />
                  )}
                </div>
                {file.status === "uploading" && (
                  <ProgressBar label={file.name} value={file.progress} />
                )}
                {file.status !== undefined && (
                  <span className={PARTS.itemError} aria-live="polite">
                    {file.status === "failed" && (file.error ?? labels.statusError)}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={disabled}
                aria-label={fileRemoveLabel(labels, file.name, removeLabel)}
                onClick={() => setFiles(removeUploadedFile(files, index))}
                className={PARTS.remove}
              >
                <Icon icon={x} size="sm" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={PARTS.footer}>
        {!invalid && description && (
          <span id={descriptionId} className={PARTS.description}>
            {description}
          </span>
        )}
        <span id={errorId} className={PARTS.error} aria-live="polite">
          {error}
        </span>
      </div>
    </div>
  );
}
