import { Conversation, Message } from "@acme/ui";

export function ConversationDemo() {
  return (
    <div style={{ maxWidth: 480 }}>
      <Conversation label="Agent session" atBottom={false} onJumpToLatest={() => {}}>
        <Message
          // oxlint-disable-next-line jsx-a11y/aria-role -- Message's contract prop is named `role`, not an HTML ARIA role
          role="user"
          author="You"
          timestamp="10:14 AM"
          content="Validate contrast ratios for the Tier 3 color tokens."
        />
        <Message
          // oxlint-disable-next-line jsx-a11y/aria-role -- Message's contract prop is named `role`, not an HTML ARIA role
          role="assistant"
          author="Assistant"
          timestamp="10:14 AM"
          content="All approval, diff, and message color pairings pass WCAG AA in light and dark modes."
        />
      </Conversation>
    </div>
  );
}
