import {
  Fieldset,
  FileUpload,
  FormField,
  NumberField,
  PinInput,
  SearchField,
  TagInput,
  TextField,
  type UploadFile,
} from "@acme/ui-nsh";
import { signal } from "nsh";
import { SectionCard } from "../SectionCard.tsx";

export function Inputs() {
  const email = signal("");
  const query = signal("");
  const quantity = signal(42);
  const code = signal("");
  const tags = signal(["tsx", "nsh"]);
  const files = signal<UploadFile[]>([{ name: "tokens.json", size: 12480 }]);
  const sent = signal<UploadFile[]>([
    { name: "interview.mp4", size: 84_934_656, status: "uploading", progress: 0.6 },
    { name: "notes.pdf", size: 184_320, status: "uploaded" },
    { name: "scan.tiff", size: 52_428_800, status: "failed", error: "The connection was lost." },
  ]);
  return (
    <SectionCard
      title="Inputs"
      description="Text, search, number, PIN, tag inputs, form fields, fieldsets, and file upload."
    >
      <Fieldset legend="Profile" description="Basic account fields.">
        <FormField label="Email" description="Used for release notifications." required>
          <TextField
            placeholder="jane@acme.dev"
            value={email()}
            onChange={(event) => email.set(event.value)}
          />
        </FormField>
        <SearchField
          label="Filter"
          placeholder="Filter components..."
          value={query()}
          onChange={(event) => query.set(event.value)}
        />
      </Fieldset>
      <TextField
        label="Workspace ID"
        description="Read-only, to select and copy."
        value="ws-7f3a9"
        readOnly
      />
      <NumberField
        label="Quantity"
        min={0}
        max={999}
        value={quantity()}
        onChange={(event) => quantity.set(event.value)}
      />
      <PinInput
        label="Verification code"
        length={4}
        value={code()}
        onChange={(event) => code.set(event.value)}
      />
      <TagInput
        label="Tags"
        placeholder="Add a tag"
        suggestions={["compose", "flutter", "nsh", "react", "rust", "swift"]}
        values={tags()}
        onValuesChange={(event) => tags.set(event.value)}
      />
      <FileUpload
        label="Attachments"
        files={files()}
        onFilesChange={(event) => files.set(event.value)}
      />
      <FileUpload
        label="Being sent"
        files={sent()}
        multiple
        onFilesChange={(event) => sent.set(event.value)}
      />
    </SectionCard>
  );
}
