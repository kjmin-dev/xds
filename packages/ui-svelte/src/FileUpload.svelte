<!--
  @component
  Lets a person drag and drop files or open the system file picker, inspect chosen files with
  their sizes, and remove them.
-->
<script module lang="ts">
  import type { FileUploadBaseProps, UploadFile } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { UploadFile, UploadStatus } from "@acme/ui-core";

  export type FileUploadProps = FileUploadBaseProps &
    RootProps & {
      onFilesChange?: (files: UploadFile[]) => void;
    };
</script>

<script lang="ts">
  import { check, fileText, upload, x } from "@acme/tokens/icons";
  import {
    addedUploadFiles,
    classes,
    FILE_UPLOAD_PARTS as PARTS,
    fileRemoveLabel,
    fileUploadMachineProps,
    formatFileSize,
    mergeUploadedFiles,
    onFormReset,
    removeUploadedFile,
    rootAttributes,
    sameUploadedFiles,
    syncFileUploadInput,
  } from "@acme/ui-core";
  import * as fileUpload from "@zag-js/file-upload";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { controllable } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import ProgressBar from "./ProgressBar.svelte";

  // `files` stays in the rest, where whether it is given at all can be asked.
  let {
    label,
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
    class: className,
    style,
    ...rest
  }: FileUploadProps = $props();

  const labels = useLabels();
  const control = controllable<readonly UploadFile[], UploadFile[]>(
    () => rest,
    "files",
    () => rest.files ?? [],
    () => defaultFiles ?? [],
    () => onFilesChange,
  );
  const files = $derived(control.current);
  let root = $state<HTMLDivElement>();
  $effect(() => {
    syncFileUploadInput(root, files);
  });
  $effect(() =>
    onFormReset(root, () => {
      if (!control.controlled) {
        control.reset();
      } else {
        syncFileUploadInput(root, files);
      }
    }),
  );
  const nativeFiles = $derived(files.flatMap((entry) => (entry.file ? [entry.file] : [])));
  const id = $props.id();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = $derived(error !== undefined);
  const service = useMachine(fileUpload.machine, () => ({
    id,
    ...fileUploadMachineProps(
      { accept, multiple, maxFiles, maxFileSize, disabled, invalid, name, dropLabel, removeLabel },
      labels(),
    ),
    acceptedFiles: nativeFiles,
    onFileAccept: (details: fileUpload.FileAcceptDetails) => {
      const incoming = addedUploadFiles(details);
      if (incoming.length === 0) return;
      const next = mergeUploadedFiles(files, incoming, { multiple, maxFiles, maxFileSize, accept });
      if (!sameUploadedFiles(files, next)) {
        control.set(next);
      } else {
        syncFileUploadInput(root, next);
      }
    },
    onFileReject: () => {
      syncFileUploadInput(root, files);
    },
  }));
  const api = $derived(fileUpload.connect(service, normalizeProps));
  const dropzoneProps = $derived.by(() => {
    const {
      role: _dropRole,
      tabindex: _dropTabIndex,
      "aria-label": _dropAriaLabel,
      ...dropzone
    } = api.getDropzoneProps();
    return dropzone;
  });
  const describedBy = $derived(invalid ? errorId : description ? descriptionId : undefined);
</script>

<div
  bind:this={root}
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-file-upload", className),
    style,
  })}
  role="group"
  aria-labelledby={api.getLabelProps().id}
>
  <label {...api.getLabelProps()} class={PARTS.label}>{label}</label>
  <div {...dropzoneProps} class={PARTS.dropzone}>
    <Icon icon={upload} size="lg" class={PARTS.dropIcon} />
    <span class={PARTS.dropText}>{dropLabel ?? labels().dropFiles}</span>
    <button {...api.getTriggerProps()} aria-describedby={describedBy} class={PARTS.trigger}>
      {browseLabel ?? labels().browseFiles}
    </button>
    <input {...api.getHiddenInputProps()} />
  </div>
  {#if files.length > 0}
    <ul class={PARTS.list}>
      {#each files as file, index (`${file.name}-${file.size ?? "na"}-${index}`)}
        <li class={PARTS.item} data-status={file.status}>
          <Icon icon={fileText} size="sm" class={PARTS.itemIcon} />
          <div class={PARTS.itemBody}>
            <div class={PARTS.itemInfo}>
              <span class={PARTS.itemName}>{file.name}</span>
              {#if file.size !== undefined}
                <span class={PARTS.itemSize}>{formatFileSize(file.size)}</span>
              {/if}
              {#if file.status === "uploaded"}
                <Icon
                  icon={check}
                  size="sm"
                  label={labels().statusSuccess}
                  class={PARTS.itemDone}
                />
              {/if}
            </div>
            {#if file.status === "uploading"}
              <ProgressBar label={file.name} value={file.progress} />
            {/if}
            {#if file.status !== undefined}
              <span class={PARTS.itemError} aria-live="polite"
                >{file.status === "failed" ? (file.error ?? labels().statusError) : ""}</span
              >
            {/if}
          </div>
          <button
            type="button"
            {disabled}
            aria-label={fileRemoveLabel(labels(), file.name, removeLabel)}
            onclick={() => control.set(removeUploadedFile(files, index))}
            class={PARTS.remove}
          >
            <Icon icon={x} size="sm" />
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  <div class={PARTS.footer}>
    {#if !invalid && description}
      <span id={descriptionId} class={PARTS.description}>{description}</span>
    {/if}
    <span id={errorId} class={PARTS.error} aria-live="polite">{error}</span>
  </div>
</div>
