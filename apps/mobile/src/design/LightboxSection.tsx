import { Button, Lightbox } from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

export function LightboxSection() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <Section title="Lightbox">
      <Button label="Open Lightbox" onPress={() => setOpen(true)} />
      <Lightbox
        open={open}
        onOpenChange={setOpen}
        index={index}
        onIndexChange={setIndex}
        items={[
          { id: "1", alt: "Design system token map", caption: "1. Token pipeline overview" },
          { id: "2", alt: "Cross-platform previews", caption: "2. Light and dark parity" },
          { id: "3", alt: "Release checklist", caption: "3. What a release checks" },
        ]}
      />
    </Section>
  );
}
