import type { UploadFile } from "../../src/file-upload.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const INITIAL: UploadFile[] = [
  { name: "report.pdf", size: 245_760, type: "application/pdf" },
  { name: "chart.png", size: 51_200, type: "image/png" },
];

export function fileUpload(): Screen {
  const { ui, el, screen } = builder<{ files: UploadFile[] }>();
  return screen({ files: INITIAL }, [
    el(
      "form",
      { id: "upload-form" },
      ui.FileUpload({
        label: "Documents",
        name: "documents",
        files: (state) => state.files,
        onFilesChange: (_, files) => ({ files }),
        accept: "image/*,.pdf",
        multiple: true,
        maxFiles: 3,
        description: "Upload PDF or image files.",
        error: (state) => (state.files.length === 0 ? "Attach at least one document." : undefined),
      }),
      ui.FileUpload({
        label: "Own upload",
        defaultFiles: [{ name: "notes.txt", size: 1024, type: "text/plain" }],
      }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    ui.FileUpload({
      label: "Locked upload",
      files: [{ name: "frozen.pdf", size: 4096 }],
      disabled: true,
    }),
    el("output", { "aria-label": "Uploaded names" }, (state) =>
      state.files.map((file) => file.name).join(","),
    ),
  ]);
}

/** Files as the app sends them; "Go on" is the next thing it says of them. */
export function uploads(): Screen {
  type State = { step: number; files: UploadFile[] };
  const { ui, el, screen } = builder<State>();
  const steps: Partial<UploadFile>[][] = [
    [{ status: "uploading" }, { status: "uploading", progress: 0.4 }],
    [
      { status: "uploading", progress: 0.25 },
      { status: "failed", error: "The server is full." },
    ],
    [{ status: "uploaded" }, { status: "failed", error: undefined }],
  ];
  const at = (files: readonly UploadFile[], step: number) =>
    files.map((file, index) => ({ ...file, progress: undefined, ...steps[step]?.[index] }));
  return screen({ step: 0, files: at(INITIAL, 0) }, [
    ui.FileUpload({
      label: "Documents",
      multiple: true,
      files: (state) => state.files,
      onFilesChange: (_, files) => ({ files }),
    }),
    ui.Button(
      { onPress: ({ step, files }) => ({ step: step + 1, files: at(files, step + 1) }) },
      "Go on",
    ),
    el("div", { style: { width: "200px" } }, ui.ProgressBar({ label: "Search" })),
  ]);
}
