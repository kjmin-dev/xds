import { mail, plus } from "@acme/tokens/icons";
import { Button, Card, EmptyState } from "@acme/ui";

export function EmptyStateDemo() {
  return (
    <Card>
      <EmptyState
        icon={mail}
        title="No messages yet"
        description="When someone writes to you, the conversation shows up here."
        action={
          <Button variant="primary" iconStart={plus}>
            New message
          </Button>
        }
      />
    </Card>
  );
}
