import { ToolCall } from "@acme/ui";

export function ToolCallDemo() {
  return (
    <div style={{ maxWidth: 460 }}>
      <ToolCall
        name="run_contrast_check"
        status="success"
        input='{"mode":"all"}'
        output='{"passed":true,"pairs":148}'
        durationMs={320}
        defaultOpen
      />
    </div>
  );
}
