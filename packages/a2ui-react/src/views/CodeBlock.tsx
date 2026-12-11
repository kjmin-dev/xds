import { CodeBlock } from "@acme/ui";
import { send, type View } from "./helpers.tsx";

export const view: View<"CodeBlock"> = ({ props }) => (
  <CodeBlock
    code={props.code ?? ""}
    language={props.language}
    title={props.title}
    showLineNumbers={props.showLineNumbers}
    copyable={props.copyable}
    copyLabel={props.copyLabel}
    copiedLabel={props.copiedLabel}
    onCopy={send(props.onCopy)}
  />
);
