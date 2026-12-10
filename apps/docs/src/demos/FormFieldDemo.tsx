import { FormField, TextField } from "@acme/ui";
import { useState } from "react";

export function FormFieldDemo() {
  const [slug, setSlug] = useState("acme-design");
  return (
    <FormField label="Workspace slug" required description="Lowercase letters and hyphens only.">
      <TextField label="Slug" value={slug} onChange={setSlug} />
    </FormField>
  );
}
