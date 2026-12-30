import type * as fileUpload from "@zag-js/file-upload";
import type { ComponentLabels } from "./labels.ts";

/** Portable representation of a chosen file across web, desktop, and touch clients. */
export type UploadFile = {
  name: string;
  /** Size in bytes, when known. */
  size?: number;
  /** MIME type, when known (e.g. `application/pdf`). */
  type?: string;
  /** Local path or URI on native/desktop clients. */
  uri?: string;
  /** Browser `File` instance on the web when dropped or picked by the person. */
  file?: File;
  /**
   * Where its upload is, which the app says as it sends the file: a bar shows under the name while
   * it goes on, a check once it is there, and `error` where it failed. Without one the file is only
   * chosen.
   */
  status?: UploadStatus;
  /** How far its upload is, from 0 to 1. Without it the bar is one of unknown length. */
  progress?: number;
  /** What went wrong with it, in place of the word for an error, while `status` is `failed`. */
  error?: string;
};

export type UploadStatus = "uploading" | "uploaded" | "failed";

/** FileUpload's props in every framework, short of `onFilesChange`. */
export type FileUploadBaseProps = {
  /** Always visible label naming the upload region. */
  label: string;
  /** Chosen files. Leave out for an uncontrolled field initialized from `defaultFiles`. */
  files?: readonly UploadFile[];
  /** Initial files of an uncontrolled web upload, restored on form reset. */
  defaultFiles?: readonly UploadFile[];
  /** Comma-separated MIME types or file extensions (e.g. `"image/*,.pdf"`). */
  accept?: string;
  /** Allows picking or dropping more than one file. Defaults to false. */
  multiple?: boolean;
  /** Maximum number of files kept in the list. */
  maxFiles?: number;
  /** Maximum size of a single file in bytes. */
  maxFileSize?: number;
  /** Help shown under the drop zone. Replaced by `error` while there is one. */
  description?: string;
  /** Validation or upload error message. */
  error?: string | undefined;
  disabled?: boolean;
  /** HTML file input name for native form submission. */
  name?: string;
  /** Overrides `browseFiles` from the closest `Labels`. */
  browseLabel?: string;
  /** Overrides `dropFiles` from the closest `Labels` in the pointer drop zone. */
  dropLabel?: string;
  /** Overrides `removeItem` from the closest `Labels` for each file's remove button. */
  removeLabel?: string;
};

export const FILE_UPLOAD_PARTS = {
  label: "acme-file-upload__label",
  dropzone: "acme-file-upload__dropzone",
  dropIcon: "acme-file-upload__drop-icon",
  dropText: "acme-file-upload__drop-text",
  trigger: "acme-file-upload__trigger",
  list: "acme-file-upload__list",
  item: "acme-file-upload__item",
  itemIcon: "acme-file-upload__item-icon",
  itemBody: "acme-file-upload__item-body",
  itemInfo: "acme-file-upload__item-info",
  itemName: "acme-file-upload__item-name",
  itemSize: "acme-file-upload__item-size",
  itemDone: "acme-file-upload__item-done",
  itemError: "acme-file-upload__item-error",
  remove: "acme-file-upload__remove",
  footer: "acme-file-upload__footer",
  description: "acme-file-upload__description",
  error: "acme-file-upload__error",
} as const;

const UNITS = ["B", "KB", "MB", "GB"] as const;

/** Formats a byte count into a short, readable size label (e.g. `240 KB`, `1.5 MB`). */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  if (unit === 0) return `${Math.round(value)} B`;
  const rounded = value >= 10 ? Math.round(value) : Number(value.toFixed(1));
  return `${rounded} ${UNITS[unit]}`;
}

/** Splits a comma-separated `accept` attribute into trimmed tokens, or undefined when empty. */
export function parseAccept(accept: string | undefined): string[] | undefined {
  if (!accept) return undefined;
  const tokens = accept
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
  return tokens.length > 0 ? tokens : undefined;
}

/** Whether `file` satisfies a comma-separated HTML `accept` filter (MIME, `type/*`, or `.ext`). */
export function matchesAccept(
  file: Pick<UploadFile, "name" | "type">,
  accept: string | undefined,
): boolean {
  const tokens = parseAccept(accept);
  if (!tokens) return true;
  const name = file.name.toLowerCase();
  const mime = (file.type ?? "").toLowerCase();
  return tokens.some((raw) => {
    const token = raw.toLowerCase();
    if (token === "*/*") return true;
    if (token.startsWith(".")) return name.endsWith(token);
    if (token.endsWith("/*")) return mime.startsWith(token.slice(0, -1));
    return mime === token;
  });
}

/** Converts a browser `File` into an `UploadFile` while preserving the original instance. */
export function uploadFileFromNative(file: File): UploadFile {
  return {
    name: file.name,
    size: file.size,
    type: file.type || undefined,
    file,
  };
}

/**
 * What the person just added, for Zag's `onFileAccept`. Zag calls it as the form is reset too, with
 * the files the machine started with, and each library sees to a reset by itself.
 */
export function addedUploadFiles(details: fileUpload.FileAcceptDetails): UploadFile[] {
  return details.reason === "form-reset" ? [] : details.files.map(uploadFileFromNative);
}

/**
 * Validates and merges newly selected or dropped files into `current`, enforcing `accept`,
 * `maxFileSize`, `multiple`, and `maxFiles`.
 */
export function mergeUploadedFiles(
  current: readonly UploadFile[],
  incoming: readonly UploadFile[],
  options: {
    multiple?: boolean;
    maxFiles?: number;
    maxFileSize?: number;
    accept?: string;
  } = {},
): UploadFile[] {
  const { multiple = false, maxFiles, maxFileSize, accept } = options;
  const valid = incoming.filter((file) => {
    if (!matchesAccept(file, accept)) return false;
    if (maxFileSize !== undefined && file.size !== undefined && file.size > maxFileSize) {
      return false;
    }
    return true;
  });
  const first = valid[0];
  if (!first) return [...current];
  if (!multiple) {
    return [first];
  }
  const limit =
    maxFiles !== undefined ? Math.max(1, Math.floor(maxFiles)) : Number.POSITIVE_INFINITY;
  const merged = [...current];
  for (const file of valid) {
    if (merged.length >= limit) break;
    const duplicate = merged.some(
      (existing) => existing.name === file.name && existing.size === file.size,
    );
    if (!duplicate) merged.push(file);
  }
  return merged;
}

/** Removes the file at `index` from `files`. */
export function removeUploadedFile(files: readonly UploadFile[], index: number): UploadFile[] {
  return files.filter((_, currentIndex) => currentIndex !== index);
}

/** Whether two file lists contain the same entries in the same order. */
export function sameUploadedFiles(a: readonly UploadFile[], b: readonly UploadFile[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (file, index) =>
      file.name === b[index]?.name &&
      file.size === b[index]?.size &&
      file.type === b[index]?.type &&
      file.uri === b[index]?.uri &&
      file.file === b[index]?.file,
  );
}

/** Syncs the hidden `<input type="file">` inside a FileUpload root to the native `File`s in `files`. */
export function syncFileUploadInput(
  element: Element | null | undefined,
  files: readonly UploadFile[],
): void {
  if (!element || typeof DataTransfer === "undefined") return;
  const input = element.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) return;
  const dt = new DataTransfer();
  for (const entry of files) {
    if (entry.file) dt.items.add(entry.file);
  }
  input.files = dt.files;
}

/** Formats the accessible label for removing a file from the list. */
export function fileRemoveLabel(
  labels: Pick<ComponentLabels, "removeItem">,
  name: string,
  override?: string,
): string {
  return (override ?? labels.removeItem).replaceAll("{name}", name);
}

/** Machine props shared across the web frameworks for `@zag-js/file-upload`. */
export function fileUploadMachineProps(
  props: {
    accept?: string;
    multiple?: boolean;
    maxFiles?: number;
    maxFileSize?: number;
    disabled?: boolean;
    invalid?: boolean;
    name?: string;
    dropLabel?: string;
    removeLabel?: string;
  },
  labels: Pick<ComponentLabels, "dropFiles" | "removeItem">,
): Omit<fileUpload.Props, "id" | "onFileAccept" | "onFileChange" | "onFileReject"> {
  // Pass `accept` as a raw string so Zag preserves wildcard MIME types verbatim, and leave
  // `maxFiles` to `mergeUploadedFiles`, which passes over what is in the list already.
  return {
    name: props.name,
    disabled: props.disabled ?? false,
    invalid: props.invalid ?? false,
    allowDrop: true,
    multiple: props.multiple ?? false,
    maxFileSize: props.maxFileSize,
    accept: props.accept as fileUpload.FileMimeType | undefined,
    translations: {
      dropzone: props.dropLabel ?? labels.dropFiles,
      removeFile: (file) => fileRemoveLabel(labels, file.name, props.removeLabel),
      filesAdded: () => "",
      filesRejected: () => "",
      fileRemoved: () => "",
    },
  };
}
