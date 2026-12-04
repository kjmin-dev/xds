import {
  // keep-sorted start case=no ignore_prefixes=type
  Checkbox,
  RadioGroup,
  SegmentedControl,
  Switch,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

// keep-sorted start block=yes newline_separated=yes
const DELIVERY = [
  { value: "standard", label: "Standard", description: "Three to five working days, free." },
  { value: "express", label: "Express", description: "The next working day." },
  { value: "pickup", label: "Pick up in store" },
] as const;

const REGIONS = [
  { value: "eu", label: "Europe" },
  { value: "us", label: "United States" },
] as const;

const SHIRT_SIZES = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
] as const;

const VIEWS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;
// keep-sorted end

export function SelectionSection({
  notifications,
  onNotificationsChange,
}: {
  /** Shared with the List and Accordion sections, which show the same setting. */
  notifications: boolean;
  onNotificationsChange: (checked: boolean) => void;
}) {
  const layout = useLayout();
  const [agreed, setAgreed] = useState(true);
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("week");
  const [delivery, setDelivery] = useState<(typeof DELIVERY)[number]["value"]>("standard");
  const [shirt, setShirt] = useState<(typeof SHIRT_SIZES)[number]["value"]>();
  return (
    <Section title="Selection">
      <View style={layout.row}>
        <Switch checked={notifications} onChange={onNotificationsChange} label="Notifications" />
        <Switch checked={false} onChange={() => {}} label="Off" />
        <Switch checked onChange={() => {}} label="Locked" disabled />
      </View>
      <View style={layout.row}>
        <Checkbox checked={agreed} onChange={setAgreed} label="Remember me" />
        <Checkbox checked={false} onChange={() => {}} label="Unchecked" />
        <Checkbox checked={false} indeterminate onChange={() => {}} label="Some selected" />
        <Checkbox checked onChange={() => {}} label="Locked" disabled />
      </View>
      <SegmentedControl
        options={VIEWS}
        value={view}
        onChange={setView}
        accessibilityLabel="Calendar view"
      />
      <SegmentedControl
        options={VIEWS}
        value={view}
        onChange={setView}
        accessibilityLabel="Calendar view"
        fullWidth
      />
      <RadioGroup label="Delivery" options={DELIVERY} value={delivery} onChange={setDelivery} />
      {/* The error goes once a size is chosen, as an error should. */}
      <RadioGroup
        label="Size"
        options={SHIRT_SIZES}
        value={shirt}
        onChange={setShirt}
        error={shirt === undefined ? "Choose a size to continue." : undefined}
      />
      <RadioGroup label="Region" options={REGIONS} value="eu" onChange={() => {}} disabled />
    </Section>
  );
}
