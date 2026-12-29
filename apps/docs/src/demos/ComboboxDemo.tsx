import { Combobox } from "@acme/ui";
import { useEffect, useState } from "react";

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

const PEOPLE = ["Ada Lovelace", "Alan Turing", "Edsger Dijkstra", "Grace Hopper"].map((name) => ({
  value: name.toLowerCase().replace(" ", "-"),
  label: name,
}));

/** Stands in for a server that finds people by a part of their name. */
function usePeople(query: string) {
  const [answer, setAnswer] = useState({ query: "", people: PEOPLE });
  useEffect(() => {
    const timer = setTimeout(() => {
      const wanted = query.toLowerCase();
      setAnswer({
        query,
        people: PEOPLE.filter(({ label }) => label.toLowerCase().includes(wanted)),
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);
  const loading = answer.query !== query;
  return { people: loading ? [] : answer.people, loading };
}

export function ComboboxDemo() {
  const [city, setCity] = useState<string>("lisbon");
  const [home, setHome] = useState<string>();
  const [owner, setOwner] = useState<string>();
  const [query, setQuery] = useState("");
  const { people, loading } = usePeople(query);
  const [offices, setOffices] = useState<string[]>(["lisbon", "seoul"]);
  const [cities, setCities] = useState(CITIES);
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
      <Combobox
        label="Owner"
        placeholder="Search people"
        options={people}
        value={owner}
        onChange={setOwner}
        filter={false}
        loading={loading}
        onQueryChange={setQuery}
        clearable
        onClear={() => setOwner(undefined)}
        description="The app searches, as on a server, and tells the list while it waits."
      />
      <div className="sm:col-span-2">
        <Combobox
          label="Offices"
          placeholder="Add an office"
          multiple
          options={cities}
          values={offices}
          onValuesChange={setOffices}
          onCreate={(name) => {
            setCities([...cities, { value: name, label: name }]);
            setOffices([...offices, name]);
          }}
          description="Choose multiple cities, or type a new one; press Backspace on an empty input to remove the last tag."
        />
      </div>
    </div>
  );
}
