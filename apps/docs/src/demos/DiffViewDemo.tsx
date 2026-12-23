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
          { type: "context", content: "const mode = theme.mode;", oldLine: 12, newLine: 12 },
          { type: "removed", content: "return resolveColor(mode);", oldLine: 13 },
          { type: "added", content: "return resolveColor(mode, contrast);", newLine: 13 },
        ]}
      />
    </div>
  );
}
