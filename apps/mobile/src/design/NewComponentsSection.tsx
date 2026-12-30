import {
  AlertDialog,
  Button,
  Checkbox,
  CodeBlock,
  Collapsible,
  CopyButton,
  DateTimePicker,
  Fieldset,
  FormField,
  TagInput,
  Text,
  TextField,
} from "@acme/ui-native";
import { useState } from "react";
import { View } from "react-native";
import { Section } from "./Section.tsx";

export function NewComponentsSection() {
  const [alertOpen, setAlertOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState("2026-03-10T09:30");
  const [slug, setSlug] = useState("acme-design");
  const [digest, setDigest] = useState(true);
  const [alerts, setAlerts] = useState(false);
  const [tags, setTags] = useState<string[]>(["design-systems", "mobile"]);

  return (
    <Section title="Extended Components">
      <View style={{ gap: 16 }}>
        <Button variant="danger" label="Delete workspace" onPress={() => setAlertOpen(true)} />
        <AlertDialog
          open={alertOpen}
          title="Delete workspace?"
          description="This removes all projects and cannot be undone."
          tone="danger"
          confirmLabel="Delete"
          onCancel={() => setAlertOpen(false)}
          onConfirm={() => setAlertOpen(false)}
          onOpenChange={setAlertOpen}
        />
        <Collapsible title="Release notes" defaultOpen>
          <Text>Includes density tokens, reduced motion, and new components.</Text>
        </Collapsible>
        <CopyButton value="npx xds create my-app" label="Copy command" />
        <CodeBlock
          title="Install"
          language="sh"
          code={"pnpm add @xds/react-native\nnpx xds doctor"}
          showLineNumbers
        />
        <CodeBlock
          title="total.ts"
          language="ts"
          code={
            '// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return "0.00";\n  return sum(prices).toFixed(2);\n}'
          }
        />
        <DateTimePicker
          label="Publish window"
          value={scheduleAt}
          onValueChange={setScheduleAt}
          clearable
          onClear={() => setScheduleAt("")}
          description="Scheduled in your local time zone."
        />
        <FormField
          label="Workspace slug"
          required
          description="Lowercase letters and hyphens only."
        >
          <TextField label="Slug" value={slug} onChange={setSlug} placeholder="acme-design" />
        </FormField>
        <Fieldset
          legend="Notification defaults"
          description="Choose how release updates reach your team."
        >
          <Checkbox label="Email digest" checked={digest} onChange={setDigest} />
          <Checkbox label="Push alerts" checked={alerts} onChange={setAlerts} />
        </Fieldset>
        <TagInput
          label="Reviewers"
          values={tags}
          suggestions={["design-systems", "accessibility", "ios", "android"]}
          placeholder="Add a tag..."
          onValuesChange={setTags}
        />
      </View>
    </Section>
  );
}
