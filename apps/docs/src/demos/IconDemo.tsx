import {
  bell,
  bookmark,
  download,
  ellipsisVertical,
  heart,
  house,
  search,
  settings,
  share2,
  star,
  thumbsUp,
} from "@acme/tokens/icons";
import { Icon, type IconGlyph } from "@acme/ui";
import { Row } from "./layout.tsx";

const FILLABLE: readonly (readonly [string, IconGlyph])[] = [
  ["heart", heart],
  ["star", star],
  ["bookmark", bookmark],
  ["thumbs-up", thumbsUp],
  ["bell", bell],
];

export function IconDemo() {
  return (
    <div className="flex flex-col gap-4 text-acme-text-primary">
      <Row>
        <Icon icon={house} label="Home" />
        <Icon icon={search} label="Search" />
        <Icon icon={bell} label="Notifications" />
        <Icon icon={settings} label="Settings" />
        <Icon icon={share2} label="Share" />
        <Icon icon={download} label="Download" />
        <Icon icon={ellipsisVertical} label="More" />
      </Row>
      <div className="flex items-end gap-3">
        {(["xs", "sm", "md", "lg", "xl"] as const).map((size) => (
          <Icon key={size} icon={house} size={size} label={`Home, ${size}`} />
        ))}
      </div>
      <Row>
        {FILLABLE.map(([name, glyph]) => (
          <span key={name} className="flex items-center gap-1">
            <Icon icon={glyph} />
            <Icon icon={glyph} filled label={`${name}, filled`} />
          </span>
        ))}
      </Row>
    </div>
  );
}
