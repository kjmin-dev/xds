import { TagInput } from "@acme/ui";
import { useState } from "react";

export function TagInputDemo() {
  const [tags, setTags] = useState(["design-systems", "react"]);
  return (
    <TagInput
      label="Reviewers"
      values={tags}
      onValuesChange={setTags}
      placeholder="Add a tag..."
      description="Press Enter or comma to add."
    />
  );
}
