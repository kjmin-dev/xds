import { Avatar } from "@acme/ui";
import { Row } from "./layout.tsx";
import { BROKEN, PORTRAIT } from "./pictures.ts";

export function AvatarDemo() {
  return (
    <Row>
      <Avatar name="Ada Lovelace" size="sm" />
      <Avatar name="Ada Lovelace" size="md" />
      <Avatar name="Ada Lovelace" size="lg" />
      <Avatar name="김민준" size="lg" />
      <Avatar name="Ada Lovelace" size="xl" />
      <Avatar name="Ada Lovelace" src={PORTRAIT} size="xl" />
      {/* A picture that fails to load leaves the initials. */}
      <Avatar name="Grace Hopper" src={BROKEN} size="xl" />
    </Row>
  );
}
