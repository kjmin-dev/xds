import { Thumbnail } from "@acme/ui";
import { BROKEN, NIGHT, PORTRAIT } from "./pictures.ts";

export function ThumbnailDemo() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Thumbnail src={NIGHT} alt="A mountain at night" badge="12:04" />
      <Thumbnail src={NIGHT} alt="" progress={0.35} />
      <Thumbnail src={PORTRAIT} alt="" ratio="1:1" badge="3:27" progress={0.8} />
      {/* A picture that fails to load leaves the placeholder. */}
      <Thumbnail src={BROKEN} alt="A picture that fails to load" ratio="4:3" />
    </div>
  );
}
