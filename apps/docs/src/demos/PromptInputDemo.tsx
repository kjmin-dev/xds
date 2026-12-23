import { PromptInput } from "@acme/ui";
import { useState } from "react";

export function PromptInputDemo() {
  const [value, setValue] = useState("Summarize the latest diff.");
  const [model, setModel] = useState("sonnet");
  const [attachments, setAttachments] = useState([{ id: "a1", label: "tokens.json" }]);
  return (
    <div style={{ maxWidth: 480 }}>
      <PromptInput
        label="Message assistant"
        value={value}
        placeholder="Ask a follow-up…"
        models={[
          { value: "sonnet", label: "Sonnet" },
          { value: "opus", label: "Opus" },
        ]}
        model={model}
        attachments={attachments}
        onChange={setValue}
        onSubmit={() => setValue("")}
        onModelChange={setModel}
        onAttach={() => {}}
        onRemoveAttachment={(id) => setAttachments((prev) => prev.filter((a) => a.id !== id))}
      />
    </div>
  );
}
