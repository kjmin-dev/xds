import { ProgressBar } from "@acme/ui";
import { Column } from "./layout.tsx";

export function ProgressBarDemo() {
  return (
    <Column>
      <ProgressBar label="Upload" value={0.6} />
    </Column>
  );
}
