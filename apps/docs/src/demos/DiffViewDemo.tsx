import { DiffView } from "@acme/ui";

export function DiffViewDemo() {
  return (
    <div style={{ maxWidth: 520 }}>
      <DiffView
        label="Token diff"
        filename="src/tokens.ts"
        layout="unified"
        showLineNumbers
        lines={[
          { type: "context", content: "const mode = theme.mode;", oldNumber: 12, newNumber: 12 },
          { type: "removed", content: "return resolveColor(mode);", oldNumber: 13 },
          { type: "added", content: "return resolveColor(mode, contrast);", newNumber: 13 },
        ]}
      />
    </div>
  );
}
