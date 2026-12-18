import { Button, ButtonGroup } from "@acme/ui";

export function ButtonGroupDemo() {
  return (
    <ButtonGroup label="View range" attached>
      <Button>Day</Button>
      <Button>Week</Button>
      <Button>Month</Button>
    </ButtonGroup>
  );
}
