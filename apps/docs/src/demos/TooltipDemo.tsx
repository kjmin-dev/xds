import { download, search, share2 } from "@acme/tokens/icons";
import { Button, IconButton, Text, Tooltip } from "@acme/ui";
import { Row } from "./layout.tsx";

export function TooltipDemo() {
  return (
    // Room above the controls, where the tooltips appear.
    <div className="flex flex-col gap-3 pt-10">
      <Row>
        <Tooltip label="Search" shortcut="⌘K">
          <IconButton icon={search} label="Search" />
        </Tooltip>
        <Tooltip label="Share">
          <IconButton icon={share2} label="Share" variant="secondary" />
        </Tooltip>
        <Tooltip label="Export as a spreadsheet" placement="bottom">
          <Button iconStart={download}>Export</Button>
        </Tooltip>
      </Row>
      <Text variant="detail" tone="secondary">
        Rest the pointer on a control, or focus it with the keyboard.
      </Text>
    </div>
  );
}
