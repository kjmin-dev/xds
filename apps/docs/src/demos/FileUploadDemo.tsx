import { FileUpload, type UploadFile } from "@acme/ui";
import { useState } from "react";

export function FileUploadDemo() {
  const [files, setFiles] = useState<UploadFile[]>([
    { name: "project-brief.pdf", size: 245_760, type: "application/pdf" },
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
      />
    </div>
  );
}
