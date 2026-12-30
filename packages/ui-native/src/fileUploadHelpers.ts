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
  /**
   * Where its upload is, which the app says as it sends the file: a bar shows under the name while
   * it goes on, a check once it is there, and `error` where it failed. Without one the file is only
   * chosen.
   */
  status?: UploadStatus | undefined;
  /** How far its upload is, from 0 to 1. Without it the bar is one of unknown length. */
  progress?: number | undefined;
  /** What went wrong with it, in place of the word for an error, while `status` is `failed`. */
  error?: string | undefined;
};

export type UploadStatus = "uploading" | "uploaded" | "failed";

const UNITS = ["B", "KB", "MB", "GB"] as const;

const EXTENSION_MIME_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".json": "application/json",
  ".zip": "application/zip",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const MIME_TOKEN = /^[a-z0-9.+-]+\/(?:\*|[a-z0-9.+-]+)$/;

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
  return `${rounded} ${UNITS[unit] ?? "GB"}`;
}

/** Splits a comma-separated `accept` filter into trimmed tokens, or undefined when empty. */
export function parseAccept(accept: string | undefined): string[] | undefined {
  if (!accept) return undefined;
  const tokens = accept
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
  return tokens.length > 0 ? tokens : undefined;
}

/** Infers a known MIME type from a filename's extension, or undefined when unrecognized. */
export function inferMimeType(name: string): string | undefined {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return undefined;
  return EXTENSION_MIME_TYPES[name.slice(dot).toLowerCase()];
}

/**
 * Maps an `accept` filter to valid MIME types for `expo-document-picker`.
 * Falls back to the wildcard MIME type if any extension is unknown so the native picker does not
 * hide matching files while `mergeUploadedFiles` still enforces the exact filter post-pick.
 */
export function documentPickerType(accept: string | undefined): string | string[] {
  const tokens = parseAccept(accept);
  if (!tokens) return "*/*";
  const mapped = new Set<string>();
  for (const raw of tokens) {
    const token = raw.toLowerCase();
    if (token === "*/*") return "*/*";
    if (token.startsWith(".")) {
      const mime = EXTENSION_MIME_TYPES[token];
      if (!mime) return "*/*";
      mapped.add(mime);
      continue;
    }
    if (!MIME_TOKEN.test(token)) return "*/*";
    mapped.add(token);
  }
  return mapped.size > 0 ? [...mapped] : "*/*";
}

/** Whether `file` satisfies a comma-separated `accept` filter (MIME, `type/*`, or `.ext`). */
export function matchesAccept(
  file: Pick<UploadFile, "name" | "type">,
  accept: string | undefined,
): boolean {
  const tokens = parseAccept(accept);
  if (!tokens) return true;
  const name = file.name.toLowerCase();
  const explicitMime = file.type?.split(";")[0]?.trim().toLowerCase() ?? "";
  const mime = explicitMime || (inferMimeType(name) ?? "");
  return tokens.some((raw) => {
    const token = raw.toLowerCase();
    if (token === "*/*") return true;
    if (token.startsWith(".")) return name.endsWith(token);
    if (token.endsWith("/*")) return mime.startsWith(token.slice(0, -1));
    return mime === token;
  });
}

/**
 * Validates and merges newly picked files into `current`, enforcing `accept`, `maxFileSize`,
 * `multiple`, and `maxFiles`.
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
  if (!multiple) return [first];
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

/** Whether two uploaded file lists contain the same files in the same order. */
export function sameUploadFiles(a: readonly UploadFile[], b: readonly UploadFile[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((file, index) => {
    const other = b[index];
    return (
      other !== undefined &&
      file.name === other.name &&
      file.size === other.size &&
      file.type === other.type &&
      file.uri === other.uri
    );
  });
}

/**
 * Merges picked files into `current`, returning `undefined` when nothing changed (no files
 * passed validation, all were duplicates, or `maxFiles` was already reached).
 */
export function applyUploadedFiles(
  current: readonly UploadFile[],
  incoming: readonly UploadFile[],
  options: {
    multiple?: boolean;
    maxFiles?: number;
    maxFileSize?: number;
    accept?: string;
  } = {},
): UploadFile[] | undefined {
  const next = mergeUploadedFiles(current, incoming, options);
  return sameUploadFiles(current, next) ? undefined : next;
}

/** Removes the file at `index` from `files`. */
export function removeUploadedFile(files: readonly UploadFile[], index: number): UploadFile[] {
  return files.filter((_, currentIndex) => currentIndex !== index);
}

/** Formats the accessible label for removing a file from the list. */
export function fileRemoveLabel(
  labels: Pick<ComponentLabels, "removeItem">,
  name: string,
  override?: string,
): string {
  return (override ?? labels.removeItem).replaceAll("{name}", name);
}
