import { clock, play } from "@acme/tokens/icons";
import { Badge } from "@acme/ui";
import { Row } from "./layout.tsx";
import { NIGHT } from "./pictures.ts";

export function BadgeDemo() {
  return (
    <div className="flex flex-col gap-3">
      <Row>
        <Badge>Draft</Badge>
        <Badge tone="accent">New</Badge>
        <Badge tone="success" dot>
          Connected
        </Badge>
        <Badge tone="warning" icon={clock}>
          Expiring
        </Badge>
        <Badge tone="danger">Failed</Badge>
      </Row>
      <span className="relative inline-flex w-fit overflow-hidden rounded-acme-md">
        <img src={NIGHT} alt="" className="h-24 w-48 object-cover" />
        <span className="absolute start-2 top-2">
          <Badge tone="overlay" icon={play}>
            2:45
          </Badge>
        </span>
      </span>
    </div>
  );
}
