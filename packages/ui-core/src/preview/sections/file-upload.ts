import { el, keep, ui } from "../kit.ts";

const SENT = [
  { name: "interview.mp4", size: 84_934_656, status: "uploading", progress: 0.6 },
  { name: "notes.pdf", size: 184_320, status: "uploaded" },
  { name: "scan.tiff", size: 52_428_800, status: "failed", error: "The connection was lost." },
] as const;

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
      label: "Being sent",
      files: SENT,
      onFilesChange: keep,
      multiple: true,
    }),
    ui.FileUpload({
      label: "Archived files",
      files: [{ name: "q1-summary.pdf", size: 184_320, type: "application/pdf" }],
      onFilesChange: keep,
      disabled: true,
    }),
  ),
];
