import { Badge, Button, Tour, TourTarget } from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

/** A tour of parts of this section, one of them out of sight at its foot. */
export function TourSection() {
  const layout = useLayout();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  return (
    <Section title="Tour">
      <View style={layout.row}>
        <TourTarget name="tour-start">
          <Button
            label="Start Tour"
            onPress={() => {
              setStep(0);
              setOpen(true);
            }}
          />
        </TourTarget>
        <TourTarget name="tour-badge">
          <Badge label="New" tone="accent" />
        </TourTarget>
      </View>
      <View style={styles.apart} />
      <TourTarget name="tour-far" style={styles.far}>
        <Badge label="Far down the page" tone="success" />
      </TourTarget>
      <Tour
        open={open}
        onOpenChange={setOpen}
        currentStep={step}
        onStepChange={setStep}
        steps={[
          {
            id: "welcome",
            title: "Welcome",
            description: "A step without a target has its card in the middle.",
          },
          {
            id: "start",
            title: "Start here",
            description: "The part a step points at stays lit, with the card beside it.",
            target: "tour-start",
          },
          {
            id: "badge",
            title: "Kept on screen",
            description: "The card stays inside the edges, however near them its target is.",
            target: "tour-badge",
          },
          {
            id: "far",
            title: "Brought into sight",
            description: "A target that is out of sight is scrolled to first.",
            target: "tour-far",
          },
        ]}
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  apart: { height: 900 },
  far: { alignSelf: "flex-end" },
});
