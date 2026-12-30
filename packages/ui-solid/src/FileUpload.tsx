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
  sameUploadedFiles,
  syncFileUploadInput,
  type UploadFile,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import * as fileUpload from "@zag-js/file-upload";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, For, Show, untrack } from "solid-js";
import { createControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { ProgressBar } from "./ProgressBar.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withStyle } from "./zag-style.ts";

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
  const labels = useLabels();
  const controlled = () => isControlled(props, "files");
  const state = createControllable<readonly UploadFile[]>({
    controlled,
    value: () => props.files ?? [],
    defaultValue: () => props.defaultFiles ?? [],
    onChange: (next) => props.onFilesChange?.([...next]),
  });
  let rootElement: HTMLDivElement | undefined;
  createEffect(state.value, (current) => {
    syncFileUploadInput(rootElement, current);
  });
  createEffect(controlled, () =>
    onFormReset(rootElement, () => {
      if (!untrack(controlled)) {
        state.reset();
      } else {
        syncFileUploadInput(rootElement, untrack(state.value));
      }
    }),
  );
  const nativeFiles = createMemo(() =>
    state.value().flatMap((entry) => (entry.file ? [entry.file] : [])),
  );
  const id = createUniqueId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = () => props.error !== undefined;
  const service = useMachine(fileUpload.machine, () => ({
    id,
    ...fileUploadMachineProps(
      {
        accept: props.accept,
        multiple: props.multiple,
        maxFiles: props.maxFiles,
        maxFileSize: props.maxFileSize,
        disabled: props.disabled,
        invalid: invalid(),
        name: props.name,
        dropLabel: props.dropLabel,
        removeLabel: props.removeLabel,
      },
      labels(),
    ),
    acceptedFiles: nativeFiles(),
    onFileAccept: (details: fileUpload.FileAcceptDetails) => {
      const incoming = addedUploadFiles(details);
      if (incoming.length === 0) return;
      const current = state.value();
      const next = mergeUploadedFiles(current, incoming, {
        multiple: props.multiple,
        maxFiles: props.maxFiles,
        maxFileSize: props.maxFileSize,
        accept: props.accept,
      });
      if (!sameUploadedFiles(current, next)) {
        state.set(next);
      } else {
        syncFileUploadInput(rootElement, next);
      }
    },
    onFileReject: () => {
      syncFileUploadInput(rootElement, untrack(state.value));
    },
  }));
  const api = createMemo(() => fileUpload.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const dropzoneProps = createMemo(() => {
    const {
      role: _dropRole,
      tabIndex: _dropTabIndex,
      tabindex: _dropTabindex,
      "aria-label": _dropAriaLabel,
      ...rest
    } = api().getDropzoneProps() as JSX.HTMLAttributes<HTMLDivElement> & { tabIndex?: number };
    return rest;
  });
  const describedBy = () => (invalid() ? errorId : props.description ? descriptionId : undefined);

  return (
    <div
      {...root}
      class={classes("acme-file-upload", props.class)}
      role="group"
      aria-labelledby={api().getLabelProps().id}
      ref={(element) => {
        rootElement = element;
      }}
    >
      <label {...api().getLabelProps()} class={PARTS.label}>
        {props.label}
      </label>
      <div {...dropzoneProps()} class={PARTS.dropzone}>
        <Icon icon={upload} size="lg" class={PARTS.dropIcon} />
        <span class={PARTS.dropText}>{props.dropLabel ?? labels().dropFiles}</span>
        <button {...api().getTriggerProps()} aria-describedby={describedBy()} class={PARTS.trigger}>
          {props.browseLabel ?? labels().browseFiles}
        </button>
        <input {...api().getHiddenInputProps()} />
      </div>
      <Show when={state.value().length > 0}>
        <ul class={PARTS.list}>
          {/* Kept by position: a file is another object each time the app says how far it is, and
            a row made anew would drop the focus of its button. */}
          <For each={state.value()} keyed={false}>
            {(file, index) => (
              <li class={PARTS.item} data-status={file().status}>
                <Icon icon={fileText} size="sm" class={PARTS.itemIcon} />
                <div class={PARTS.itemBody}>
                  <div class={PARTS.itemInfo}>
                    <span class={PARTS.itemName}>{file().name}</span>
                    <Show when={file().size !== undefined}>
                      <span class={PARTS.itemSize}>{formatFileSize(file().size ?? 0)}</span>
                    </Show>
                    <Show when={file().status === "uploaded"}>
                      <Icon
                        icon={check}
                        size="sm"
                        label={labels().statusSuccess}
                        class={PARTS.itemDone}
                      />
                    </Show>
                  </div>
                  <Show when={file().status === "uploading"}>
                    <ProgressBar label={file().name} value={file().progress} />
                  </Show>
                  <Show when={file().status !== undefined}>
                    <span class={PARTS.itemError} aria-live="polite">
                      {file().status === "failed" ? (file().error ?? labels().statusError) : ""}
                    </span>
                  </Show>
                </div>
                <button
                  type="button"
                  disabled={props.disabled}
                  aria-label={fileRemoveLabel(labels(), file().name, props.removeLabel)}
                  onClick={() => state.set(removeUploadedFile(state.value(), index))}
                  class={PARTS.remove}
                >
                  <Icon icon={x} size="sm" />
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
      <div class={PARTS.footer}>
        <Show when={!invalid() && props.description}>
          <span id={descriptionId} class={PARTS.description}>
            {props.description}
          </span>
        </Show>
        <span id={errorId} class={PARTS.error} aria-live="polite">
          {props.error}
        </span>
      </div>
    </div>
  );
}
