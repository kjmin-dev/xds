import { bookmark, chevronDown, download, heart, plus, settings } from "@acme/tokens/icons";
import { Button } from "@acme/ui";
import { useState } from "react";
import { Row } from "./layout.tsx";

export function ButtonDemo() {
  const [liked, setLiked] = useState(true);
  const [saved, setSaved] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Row>
        <Button variant="primary">Save</Button>
        <Button variant="secondary">Cancel</Button>
        <Button variant="ghost">Skip</Button>
        <Button variant="danger">Delete</Button>
      </Row>
      <Row>
        <Button variant="primary" size="sm">
          Small
        </Button>
        <Button variant="primary" size="md">
          Medium
        </Button>
        <Button variant="primary" size="lg">
          Large
        </Button>
        <Button variant="primary" disabled>
          Disabled
        </Button>
        <Button variant="primary" loading>
          Saving
        </Button>
      </Row>
      <Row>
        <Button variant="primary" iconStart={plus}>
          New
        </Button>
        <Button iconEnd={chevronDown}>Options</Button>
        <Button iconStart={download} loading>
          Export
        </Button>
        <Button variant="ghost" iconStart={settings} aria-label="Settings" />
      </Row>
      <Row>
        <Button iconStart={heart} selected={liked} onPress={() => setLiked(!liked)}>
          Like
        </Button>
        <Button
          variant="ghost"
          iconStart={bookmark}
          selected={saved}
          onPress={() => setSaved(!saved)}
        >
          Save
        </Button>
      </Row>
    </div>
  );
}
