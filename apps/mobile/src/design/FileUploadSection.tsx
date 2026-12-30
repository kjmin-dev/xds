import { FileUpload, type UploadFile } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

const SAMPLE_DOCUMENTS: readonly UploadFile[] = [
  { name: "quarterly-report.pdf", size: 245_760, type: "application/pdf" },
  { name: "meeting-notes.txt", size: 1_840, type: "text/plain" },
  { name: "budget-2026.pdf", size: 1_572_864, type: "application/pdf" },
];

const SENT: readonly UploadFile[] = [
  { name: "interview.mp4", size: 84_934_656, status: "uploading", progress: 0.6 },
  { name: "notes.pdf", size: 184_320, status: "uploaded" },
  { name: "scan.tiff", size: 52_428_800, status: "failed", error: "The connection was lost." },
];

export function FileUploadSection() {
  const [receipt, setReceipt] = useState<UploadFile[]>([]);
  const [attachments, setAttachments] = useState<UploadFile[]>([
    { name: "quarterly-report.pdf", size: 245_760, type: "application/pdf" },
    { name: "meeting-notes.txt", size: 1_840, type: "text/plain" },
  ]);
  const [contract, setContract] = useState<UploadFile[]>([]);

  return (
    <Section title="File upload">
      <FileUpload
        label="Receipt"
        files={receipt}
        onFilesChange={setReceipt}
        accept="image/*,.pdf"
        maxFileSize={5 * 1024 * 1024}
        description="PDF or image, up to 5 MB."
        onPick={() => [{ name: "receipt-042.pdf", size: 128_400, type: "application/pdf" }]}
      />
      <FileUpload
        label="Attachments"
        files={attachments}
        onFilesChange={setAttachments}
        multiple
        maxFiles={4}
        description="Up to four files."
        onPick={() => {
          const next = SAMPLE_DOCUMENTS.find(
            (candidate) => !attachments.some((existing) => existing.name === candidate.name),
          );
          return next ? [next] : [];
        }}
      />
      <FileUpload
        label="Signed contract"
        files={contract}
        onFilesChange={setContract}
        accept=".pdf"
        error={contract.length === 0 ? "Attach a PDF to continue." : undefined}
        onPick={() => [{ name: "signed-contract.pdf", size: 512_000, type: "application/pdf" }]}
      />
      <FileUpload label="Being sent" files={SENT} multiple />
      <FileUpload
        label="Archived attachments"
        files={[{ name: "annual-summary.pdf", size: 3_145_728, type: "application/pdf" }]}
        disabled
      />
    </Section>
  );
}
