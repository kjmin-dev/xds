import { Message } from "@acme/ui";
import { useState } from "react";

export function MessageDemo() {
  const [branch, setBranch] = useState(0);
  const [feedback, setFeedback] = useState<"up" | "down" | undefined>("up");
  return (
    <div style={{ maxWidth: 480 }}>
      <Message
        // oxlint-disable-next-line jsx-a11y/aria-role -- Message's contract prop is named `role`, not an HTML ARIA role
        role="assistant"
        author="Assistant"
        timestamp="10:14 AM"
        content="Updated contrast pairs for approval, diff, and message tokens."
        branchIndex={branch}
        branchCount={2}
        feedback={feedback}
        onBranchChange={setBranch}
        onCopy={() => {}}
        onRegenerate={() => {}}
        onFeedback={setFeedback}
      />
    </div>
  );
}
