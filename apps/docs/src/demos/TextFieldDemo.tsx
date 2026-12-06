import { search } from "@acme/tokens/icons";
import { Icon, Text, TextField } from "@acme/ui";
import { useState } from "react";
import { Column } from "./layout.tsx";

export function TextFieldDemo() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("correct-horse");
  const [code, setCode] = useState("12345");
  const [error, setError] = useState<string | undefined>("That code is wrong or has expired.");
  const [query, setQuery] = useState("");
  const [bio, setBio] = useState("Writes programs for machines that do not exist yet.");
  return (
    <Column>
      <TextField
        label="Email"
        type="email"
        placeholder="name@example.com"
        description="We send the sign-in code to this address."
        value={email}
        onChange={setEmail}
      />
      <TextField
        label="Password"
        secure
        autoComplete="current-password"
        description="Masked across every client with the secure flag."
        value={password}
        onChange={setPassword}
      />
      <TextField
        label="Sign-in code"
        inputMode="numeric"
        value={code}
        error={error}
        onChange={(value) => {
          setCode(value);
          setError(undefined);
        }}
      />
      <TextField label="Organization" value="Acme Inc." disabled onChange={() => {}} />
      <TextField
        label="Search"
        placeholder="Projects, people, files"
        leading={<Icon icon={search} size="sm" />}
        value={query}
        onChange={setQuery}
      />
      <TextField
        label="Weight"
        inputMode="decimal"
        value="72.5"
        onChange={() => {}}
        trailing={
          <Text variant="detail" tone="inherit" as="span">
            kg
          </Text>
        }
      />
      <TextField
        label="Bio"
        description="Shown on your profile."
        multiline
        maxLength={80}
        value={bio}
        onChange={setBio}
      />
    </Column>
  );
}
