import { fileText, mail } from "@acme/tokens/icons";
import { Avatar, Badge, Card, CountBadge, Divider, Icon, ListRow, Switch, Text } from "@acme/ui";
import { useState } from "react";
import { Column } from "./layout.tsx";

export function ListRowDemo() {
  const [on, setOn] = useState(true);
  return (
    <Column>
      <Card flush>
        <ListRow
          title="Ada Lovelace"
          description="ada@example.com"
          leading={<Avatar name="Ada Lovelace" />}
          trailing={<Badge tone="accent">Owner</Badge>}
        />
        <Divider />
        <ListRow
          title="Notifications"
          description="Mentions and replies"
          trailing={<Switch aria-label="Notifications" checked={on} onChange={setOn} />}
        />
        <Divider />
        <ListRow
          title="Language"
          trailing={<Text tone="secondary">English</Text>}
          chevron
          onPress={() => {}}
        />
      </Card>
      <Card flush>
        <ListRow
          compact
          leading={<Icon icon={mail} size="sm" className="text-acme-text-secondary" />}
          title="Inbox"
          trailing={<CountBadge count={12} label="12 unread" />}
          selected
          onPress={() => {}}
        />
        <ListRow
          compact
          leading={<Icon icon={fileText} size="sm" className="text-acme-text-secondary" />}
          title="Drafts"
          onPress={() => {}}
        />
      </Card>
    </Column>
  );
}
