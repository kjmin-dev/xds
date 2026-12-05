import { el, keep, ui } from "../kit.ts";

export const fileUpload = () => [
  el(
    "div",
    { class: "grid gap-6 sm:grid-cols-2" },
    ui.FileUpload({
      label: "Attachments",
      files: (state) => state.attachments,
      onFilesChange: (_, files) => ({ attachments: files }),
      accept: "image/*,.pdf",
      multiple: true,
      maxFiles: 4,
      description: "PNG, JPG or PDF up to 10 MB each.",
    }),
    ui.FileUpload({
      label: "Signed contract",
      files: [],
      onFilesChange: keep,
      accept: ".pdf",
      error: "Attach a signed PDF to continue.",
    }),
    ui.FileUpload({
      label: "Archived files",
      files: [{ name: "q1-summary.pdf", size: 184_320, type: "application/pdf" }],
      onFilesChange: keep,
      disabled: true,
    }),
  ),
];
