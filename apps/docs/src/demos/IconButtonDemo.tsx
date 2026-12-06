import { download, pin, settings, star } from "@acme/tokens/icons";
import { type ButtonVariant, IconButton } from "@acme/ui";
import { useState } from "react";
import { Row } from "./layout.tsx";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];

export function IconButtonDemo() {
  const [pinned, setPinned] = useState(true);
  return (
    <div className="flex flex-col gap-3">
      <Row>
        {VARIANTS.map((variant) => (
          <IconButton
            key={variant}
            icon={settings}
            label={`Settings, ${variant}`}
            variant={variant}
          />
        ))}
      </Row>
      <Row>
        <IconButton icon={download} label="Download, small" size="sm" />
        <IconButton icon={download} label="Download" />
        <IconButton icon={download} label="Download, large" size="lg" />
        <IconButton icon={download} label="Download, unavailable" disabled />
        <IconButton icon={download} label="Downloading" variant="secondary" loading />
      </Row>
      <Row>
        <IconButton icon={pin} label="Pin" selected={pinned} onPress={() => setPinned(!pinned)} />
        <IconButton icon={star} label="Star" variant="secondary" selected />
        <IconButton icon={star} label="Star" variant="secondary" selected={false} />
      </Row>
    </div>
  );
}
