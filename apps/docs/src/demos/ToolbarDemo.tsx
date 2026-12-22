import { Button, Toolbar } from "@acme/ui";

export function ToolbarDemo() {
  return (
    <Toolbar label="Text formatting">
      <Button size="sm" variant="secondary">
        Bold
      </Button>
      <Button size="sm" variant="secondary">
        Italic
      </Button>
      <Button size="sm" variant="secondary">
        Underline
      </Button>
    </Toolbar>
  );
}
