import { readFileSync } from "node:fs";
import { join } from "node:path";

const contract = JSON.parse(
  readFileSync(join(import.meta.dirname, "../design/components.json"), "utf8"),
) as { components: { clients: Record<string, unknown> }[] };

/**
 * How many components of the contract a client has. What a published package says of itself takes
 * the number from here, since one written by hand is out of date at the next component.
 */
export function componentCount(client: string): number {
  const count = contract.components.filter(({ clients }) => client in clients).length;
  if (count === 0) throw new Error(`No component of design/components.json is for "${client}"`);
  return count;
}
