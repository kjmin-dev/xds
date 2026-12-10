import { CodeBlock } from "@acme/ui";

export function CodeBlockDemo() {
  return (
    <CodeBlock
      title="Verify"
      language="sh"
      code={"xds doctor\nmise run check:affected"}
      showLineNumbers
    />
  );
}
