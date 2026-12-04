import { useState } from "react";

/** The filters that are on, and a way to turn one on or off. The chips themselves hold none. */
export function useFilters(initial: readonly string[]) {
  const [on, setOn] = useState(initial);
  const toggle = (name: string) =>
    setOn(on.includes(name) ? on.filter((other) => other !== name) : [...on, name]);
  return [on, toggle] as const;
}
