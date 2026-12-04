import { sameItemProps } from "@acme/ui-core";
import { type Accessor, createMemo } from "solid-js";

/**
 * The props a machine gives one row's part, followed only while they draw something else
 * (`sameItemProps`). Read through `api()`, a row's props are made anew on every change to the
 * machine, and each row's spread would set its attributes and its handlers again; this way a
 * step of the highlight sets them on the two rows it moves between.
 */
export function createItemProps<T extends object>(props: () => T): Accessor<T> {
  return createMemo(props, { equals: sameItemProps });
}
