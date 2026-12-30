import { pencil, search as searchIcon, x } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Button,
  Icon,
  SearchField,
  Text,
  TextField,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

export function FieldsSection() {
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("correct-horse");
  const [query, setQuery] = useState("");
  const [weight, setWeight] = useState("72");
  const [bio, setBio] = useState("Wrote the first program.");
  const [search, setSearch] = useState("");
  const [found, setFound] = useState("quarterly report");
  return (
    <Section title="Text fields">
      <TextField
        label="Email"
        placeholder="name@example.com"
        description="We send the sign-in code to this address."
        value={value}
        onChange={setValue}
      />
      <TextField
        label="Password"
        description="Masked with the secure flag."
        value={password}
        onChange={setPassword}
        secure
      />
      <TextField
        label="Sign-in code"
        value="12345"
        onChange={() => {}}
        error="That code is wrong or has expired."
      />
      <TextField label="Organization" value="Acme Inc." onChange={() => {}} disabled />
      <TextField
        label="Workspace ID"
        description="Read-only, to select and copy."
        value="ws-7f3a9"
        onChange={() => {}}
        readOnly
      />
      <TextField
        label="Search"
        placeholder="People and teams"
        value={query}
        onChange={setQuery}
        leading={<Icon icon={searchIcon} />}
        trailing={
          <Button
            variant="ghost"
            size="sm"
            iconStart={x}
            accessibilityLabel="Clear the search"
            onPress={() => setQuery("")}
          />
        }
      />
      <TextField
        label="Weight"
        value={weight}
        onChange={setWeight}
        keyboardType="decimal-pad"
        trailing={<Text>kg</Text>}
      />
      <TextField
        label="About you"
        description="Shown on your profile."
        value={bio}
        onChange={setBio}
        multiline
        rows={3}
        maxLength={80}
        leading={<Icon icon={pencil} />}
      />
      <SearchField
        label="Search people"
        placeholder="Search people"
        value={search}
        onChange={setSearch}
      />
      <SearchField label="Search files" value={found} onChange={setFound} onSubmit={() => {}} />
      <SearchField
        label="Search the archive"
        placeholder="Unavailable offline"
        value=""
        onChange={() => {}}
        disabled
      />
    </Section>
  );
}
