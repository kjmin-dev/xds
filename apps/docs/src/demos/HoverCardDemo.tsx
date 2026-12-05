import { Button, HoverCard, Link } from "@acme/ui";

export function HoverCardDemo() {
  return (
    <HoverCard trigger={<Button>Project owner</Button>}>
      <Link href="#team">Design systems team</Link>
    </HoverCard>
  );
}
