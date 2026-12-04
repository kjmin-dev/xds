import { AvatarStack } from "@acme/ui";
import { PORTRAIT } from "./pictures.ts";

const PEOPLE = [
  { name: "Ada Lovelace", src: PORTRAIT },
  { name: "Grace Hopper" },
  { name: "Alan Turing" },
  { name: "Katherine Johnson" },
  { name: "Margaret Hamilton" },
  { name: "Barbara Liskov" },
];

export function AvatarStackDemo() {
  return (
    // On a surface, which is the color of the ring between two avatars.
    <div className="flex w-fit flex-wrap items-center gap-6 rounded-acme-lg bg-acme-background-surface p-4">
      <AvatarStack people={PEOPLE.slice(0, 3)} />
      <AvatarStack people={PEOPLE} />
      <AvatarStack people={PEOPLE} max={2} size="lg" label="The design team, 6 people" />
    </div>
  );
}
