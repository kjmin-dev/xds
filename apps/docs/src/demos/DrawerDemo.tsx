import { Button, Drawer, Select, TextField } from "@acme/ui";
import { useState } from "react";
export function DrawerDemo() {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<"start" | "end">("end");
  return (
    // Tall enough for the open side panel and its inner Select list inside the demo frame.
    <div className="flex min-h-80 items-start gap-4">
      <Button
        onPress={() => {
          setSide("start");
          setOpen(true);
        }}
      >
        Open from start
      </Button>
      <Button
        onPress={() => {
          setSide("end");
          setOpen(true);
        }}
      >
        Open from end
      </Button>
      <Drawer
        title="Project details"
        description="Review details without leaving the page."
        open={open}
        side={side}
        onClose={() => setOpen(false)}
        actions={<Button onPress={() => setOpen(false)}>Done</Button>}
      >
        <TextField label="Project name" defaultValue="Weekly report" />
        <Select
          label="Visibility"
          options={[
            { value: "team", label: "Team" },
            { value: "private", label: "Private" },
          ]}
          defaultValue="team"
        />
      </Drawer>
    </div>
  );
}
