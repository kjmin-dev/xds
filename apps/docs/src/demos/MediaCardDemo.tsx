import { clock, ellipsisVertical, share2 } from "@acme/tokens/icons";
import { Avatar, IconButton, MediaCard, Menu, Text } from "@acme/ui";
import { useState } from "react";
import { NIGHT, PORTRAIT } from "./pictures.ts";

export function MediaCardDemo() {
  const [opened, setOpened] = useState("Nothing opened yet.");
  const actions = (title: string) => (
    <Menu
      label={`Actions for ${title}`}
      align="end"
      trigger={<IconButton icon={ellipsisVertical} label="More actions" />}
      items={[
        {
          label: "Save to watch later",
          icon: clock,
          onSelect: () => setOpened(`Saved ${title}.`),
        },
        { label: "Share", icon: share2, onSelect: () => setOpened(`Shared ${title}.`) },
      ]}
    />
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="grid items-start gap-2 sm:grid-cols-2">
        <MediaCard
          src={NIGHT}
          title="Night hike above the city: four hours, twelve kilometres and one long staircase"
          meta={["Ada Lovelace", "12K views · 3 days ago"]}
          badge="12:04"
          progress={0.35}
          leading={<Avatar name="Ada Lovelace" src={PORTRAIT} />}
          action={actions("Night hike")}
          onPress={() => setOpened("Opened Night hike.")}
        />
        <MediaCard
          layout="horizontal"
          src={NIGHT}
          title="Ten small changes that make a report easier to read"
          meta={["Grace Hopper", "5 min read"]}
          badge="5:12"
          action={actions("Ten small changes")}
          onPress={() => setOpened("Opened Ten small changes.")}
        />
      </div>
      <Text variant="detail" tone="secondary">
        {opened}
      </Text>
    </div>
  );
}
