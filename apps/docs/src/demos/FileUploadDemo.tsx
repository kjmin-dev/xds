import { FileUpload, type UploadFile } from "@acme/ui";
import { useState } from "react";

export function FileUploadDemo() {
  const [files, setFiles] = useState<UploadFile[]>([
    { name: "project-brief.pdf", size: 245_760, type: "application/pdf" },
    { name: "architecture.png", size: 84_920, type: "image/png" },
  ]);
  return (
    <div className="grid max-w-md gap-6">
      <FileUpload
        label="Attachments"
        files={files}
        onFilesChange={setFiles}
        accept="image/*,.pdf"
        multiple
        maxFiles={4}
        description="PNG, JPG or PDF up to 10 MB each."
        error={files.length === 0 ? "Attach at least one file." : undefined}
      />
      <FileUpload
        label="Archived documents"
        files={[{ name: "signed-contract.pdf", size: 1_048_576, type: "application/pdf" }]}
        disabled
      />
    </div>
  );
}
