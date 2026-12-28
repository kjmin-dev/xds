import { Select } from "@acme/ui";
import { useState } from "react";

const ROOMS = [
  { value: "maple", label: "Maple", group: "First floor" },
  {
    value: "cedar",
    label: "Cedar",
    description: "Closed for repairs",
    disabled: true,
    group: "First floor",
  },
  { value: "birch", label: "Birch", group: "Second floor" },
  { value: "elm", label: "Elm", group: "Second floor" },
];

export function SelectDemo() {
  const [plan, setPlan] = useState<string>("team");
  const [country, setCountry] = useState<string>();
  const [room, setRoom] = useState<string | undefined>("maple");
  const [days, setDays] = useState<string[]>(["mon", "thu"]);
  return (
    // Tall enough for the open list, which would otherwise be cut off by the frame.
    <div className="grid min-h-80 content-start gap-4 sm:grid-cols-2">
      <Select
        label="Plan"
        options={[
          { value: "free", label: "Free", description: "Up to 3 projects" },
          { value: "team", label: "Team", description: "Up to 20 people" },
          { value: "business", label: "Business", description: "Single sign-on and audit logs" },
        ]}
        value={plan}
        onChange={setPlan}
        description="Change it at any time."
      />
      <Select
        label="Country"
        placeholder="Choose a country"
        options={["France", "Germany", "Japan", "Korea", "Spain"].map((name) => ({
          value: name.toLowerCase(),
          label: name,
        }))}
        value={country}
        onChange={setCountry}
        {...(country === undefined ? { error: "Choose the country of the invoice." } : {})}
      />
      <Select
        label="Reminder days"
        placeholder="Choose days"
        options={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((day) => ({
          value: day.slice(0, 3).toLowerCase(),
          label: day,
        }))}
        multiple
        values={days}
        onValuesChange={setDays}
        description="Choose as many as you like."
      />
      <Select
        label="Meeting room"
        placeholder="Choose a room"
        options={ROOMS}
        value={room}
        onChange={setRoom}
        clearable
        onClear={() => setRoom(undefined)}
        description="Listed by floor; one is closed."
      />
      <Select
        label="Currency"
        options={[{ value: "eur", label: "Euro" }]}
        value="eur"
        onChange={() => {}}
        disabled
      />
    </div>
  );
}
