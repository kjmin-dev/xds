import { Button, Card, Text } from "@acme/ui";
import { useState } from "react";
import { Column } from "./layout.tsx";
import { NIGHT } from "./pictures.ts";

export function CardDemo() {
  const [picked, setPicked] = useState(true);
  return (
    <Column>
      <Card
        title="Weekly report"
        description="Sent every Monday at 9:00."
        actions={<Button size="sm">Edit</Button>}
      >
        <Text tone="secondary">A card groups related content.</Text>
      </Card>
      <Card
        title="Night hike"
        description="Media runs edge to edge."
        media={<img src={NIGHT} alt="" className="h-28 object-cover" />}
      />
      <Card
        title="Yearly billing"
        description={picked ? "Selected. Press to clear." : "Press to select."}
        selected={picked}
        onPress={() => setPicked(!picked)}
      />
    </Column>
  );
}
