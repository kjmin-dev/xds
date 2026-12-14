import { Button, CopyButton, IconButton, ToggleGroup } from "@acme/ui-nsh";
import { signal } from "nsh";
import { Row, SectionCard } from "../SectionCard.tsx";

export function Actions() {
  const formats = signal(["bold"]);
  return (
    <SectionCard
      title="Actions"
      description="Buttons, icon buttons, copy buttons, and toggle groups."
    >
      <Row>
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button loading>Loading</Button>
        <Button disabled>Disabled</Button>
      </Row>
      <Row>
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
        <Button size="lg">Large</Button>
        <Button iconStart="plus" iconEnd="chevron-down" variant="secondary">
          With icons
        </Button>
        <IconButton icon="plus" label="Add item" />
        <CopyButton value="nsh run --target ios" />
      </Row>
      <ToggleGroup
        label="Formatting"
        multiple
        options={[
          { value: "bold", label: "Bold", icon: "check" },
          { value: "italic", label: "Italic", icon: "star" },
          { value: "code", label: "Code", icon: "bookmark" },
        ]}
        values={formats()}
        onValuesChange={(event) => formats.set(event.value)}
      />
    </SectionCard>
  );
}
