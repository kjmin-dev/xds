import { Combobox } from "@acme/ui";
import { useState } from "react";

const CITIES = [
  "Berlin",
  "Busan",
  "Lisbon",
  "Melbourne",
  "Osaka",
  "São Paulo",
  "Seoul",
  "Toronto",
].map((city) => ({ value: city.toLowerCase().replace(/\s+/g, "-"), label: city }));

export function ComboboxDemo() {
  const [city, setCity] = useState<string>("lisbon");
  const [home, setHome] = useState<string>();
  const [offices, setOffices] = useState<string[]>(["lisbon", "seoul"]);
  return (
    // Tall enough for the open list, which would otherwise be cut off by the frame.
    <div className="grid min-h-96 content-start gap-4 sm:grid-cols-2">
      <Combobox
        label="City"
        placeholder="Search cities"
        options={CITIES}
        value={city}
        onChange={setCity}
        description="Type a few letters, such as “sa”."
      />
      <Combobox
        label="Home city"
        placeholder="Search cities"
        options={CITIES}
        value={home}
        onChange={setHome}
        {...(home === undefined ? { error: "Choose the city you live in." } : {})}
      />
      <div className="sm:col-span-2">
        <Combobox
          label="Offices"
          placeholder="Add an office"
          multiple
          options={CITIES}
          values={offices}
          onValuesChange={setOffices}
          description="Choose multiple cities; press Backspace on an empty input to remove the last tag."
        />
      </div>
    </div>
  );
}
