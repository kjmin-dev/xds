import { CASES, Preview } from "@acme/a2ui-react/preview";
import { Divider, Select, Text } from "@acme/ui";
import { useState, useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/**
 * The A2UI extension's recorded cases, replayed through A2UI's renderer with the xds catalogs:
 * no agent and no model, only the messages one would send. What the surface sends back is
 * listed below it, as an app would forward it to its agent.
 */
export function A2uiDemo() {
  // A2UI's surface reads its state in a way React cannot render on the server, so the build
  // draws the rest of the example and the browser adds the surface as it hydrates.
  const inBrowser = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  // The cases are in alphabetical order, which says nothing of where to start: a form with
  // checks shows values, checks and an action at once.
  const [name, setName] = useState<string>(
    CASES.some((candidate) => candidate.name === "booking") ? "booking" : (CASES[0]?.name ?? ""),
  );
  const [sent, setSent] = useState<string[]>([]);
  const entry = CASES.find((candidate) => candidate.name === name);
  return (
    // Tall enough for a dialog, a menu or a calendar that a case opens.
    <div className="flex min-h-96 w-full max-w-xl flex-col gap-6">
      <Select
        label="Recorded stream"
        options={CASES.map((candidate) => ({ value: candidate.name, label: candidate.title }))}
        value={name}
        onChange={(next) => {
          setName(next);
          setSent([]);
        }}
        description={entry?.description}
      />
      <Divider />
      {inBrowser && (
        <Preview
          key={name}
          name={name}
          onAction={(action) => {
            setSent((list) => [...list, `${action.name} ${JSON.stringify(action.context)}`]);
          }}
        />
      )}
      <Divider />
      <section aria-label="Sent to the agent" className="flex flex-col gap-2">
        <Text variant="label">Sent to the agent</Text>
        {sent.length === 0 ? (
          <Text variant="detail" tone="secondary">
            Nothing yet: press a button or change a field above.
          </Text>
        ) : (
          sent.map((line, index) => (
            <code key={index} className="text-acme-detail text-acme-text-secondary">
              {line}
            </code>
          ))
        )}
      </section>
    </div>
  );
}
