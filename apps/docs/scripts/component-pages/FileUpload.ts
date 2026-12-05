import type { Component } from "../components.ts";

export const FileUploadPage: Component = {
  name: "FileUpload",
  slug: "file-upload",
  summary: "Lets a person choose one or more files, review their sizes, and remove them.",
  guidance: [
    "Pointer clients draw a drag-and-drop zone with a picker button. Touch clients draw a picker trigger with the chosen file list, connecting to optional native pickers or an app-supplied onPick handler and degrading cleanly without extra dependencies.",
    "Always provide a visible label. Use description to communicate accepted formats and size limits, and clear error once the selection becomes valid.",
    "Set multiple when more than one file may be attached, and bound the count and size with maxFiles and maxFileSize.",
  ],
  example: `import { FileUpload, type UploadFile } from "@acme/ui";

<FileUpload
  label="Attachments"
  files={files}
  onFilesChange={setFiles}
  accept="image/*,.pdf"
  multiple
  maxFiles={4}
  description="PNG, JPG or PDF up to 10 MB each."
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required visible label naming the upload field.",
    },
    {
      name: "files",
      type: "readonly UploadFile[]",
      description: "Controlled list of chosen files.",
    },
    {
      name: "defaultFiles",
      type: "readonly UploadFile[]",
      description: "Initial files for an uncontrolled web field.",
    },
    {
      name: "onFilesChange",
      type: "(files: UploadFile[]) => void",
      description: "Called when files are added or removed.",
    },
    {
      name: "onPick",
      type: "() => Promise<UploadFile[] | null | undefined> | UploadFile[] | null | undefined | void",
      description:
        "Optional custom file picker callback overriding or standing in for the platform picker.",
    },
    {
      name: "name",
      type: "string",
      description: "HTML file input name for native form submission.",
    },
    {
      name: "accept",
      type: "string",
      description: "Comma-separated MIME types or file extensions (e.g. `image/*,.pdf`).",
    },
    { name: "multiple", type: "boolean", description: "Allows selecting more than one file." },
    { name: "maxFiles", type: "number", description: "Maximum number of files kept in the list." },
    { name: "maxFileSize", type: "number", description: "Maximum size per file in bytes." },
    {
      name: "description",
      type: "string",
      description: "Help text shown under the upload region.",
    },
    { name: "error", type: "string", description: "Validation or upload error message." },
    {
      name: "disabled",
      type: "boolean",
      description: "Disables picking, dropping, and removing files.",
    },
    {
      name: "browseLabel",
      type: "string",
      description: "Overrides `Labels.browseFiles` on the picker button.",
    },
    {
      name: "dropLabel",
      type: "string",
      description: "Overrides `Labels.dropFiles` in pointer drop zones.",
    },
    {
      name: "removeLabel",
      type: "string",
      description: "Overrides `Labels.removeItem` (`{name}` placeholder).",
    },
  ],
  demo: "web",
  preview: "FileUpload",
};
