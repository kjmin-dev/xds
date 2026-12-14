import {
  Checkbox,
  CheckboxGroup,
  RadioGroup,
  Rating,
  SegmentedControl,
  Slider,
  Switch,
} from "@acme/ui-nsh";
import { signal } from "nsh";
import { space } from "../../theme.ts";
import { Row, SectionCard } from "../SectionCard.tsx";

export function Controls() {
  const accepted = signal(true);
  const notifications = signal(true);
  const channels = signal(["email"]);
  const speed = signal("balanced");
  const span = signal(1);
  const volume = signal(40);
  const stars = signal(4);
  return (
    <SectionCard
      title="Controls"
      description="Checkboxes, switches, radio groups, segmented controls, sliders, and ratings."
    >
      <Row gap={space[4]}>
        <Checkbox
          label="Accept terms"
          checked={accepted()}
          onChange={(event) => accepted.set(event.value)}
        />
        <Checkbox label="Indeterminate" indeterminate />
        <Switch
          label="Notifications"
          checked={notifications()}
          onChange={(event) => notifications.set(event.value)}
        />
      </Row>
      <CheckboxGroup
        label="Channels"
        options={[
          { value: "email", label: "Email" },
          { value: "push", label: "Push" },
          { value: "sms", label: "SMS" },
        ]}
        values={channels()}
        onValuesChange={(event) => channels.set(event.value)}
      />
      <RadioGroup
        label="Mode"
        options={[
          { value: "fast", label: "Fast" },
          { value: "balanced", label: "Balanced" },
          { value: "thorough", label: "Thorough" },
        ]}
        value={speed()}
        onChange={(event) => speed.set(event.value)}
      />
      <SegmentedControl
        label="Span"
        options={["Day", "Week", "Month"]}
        value={span()}
        onChange={(event) => span.set(event.value)}
      />
      <Slider
        label="Volume"
        min={0}
        max={100}
        showValue
        value={volume()}
        onChange={(event) => volume.set(event.value)}
      />
      <Rating
        label="Quality"
        max={5}
        value={stars()}
        onChange={(event) => stars.set(event.value)}
      />
    </SectionCard>
  );
}
