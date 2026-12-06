// A list draws all its rows from one machine, which makes every row's props anew on any change
// to it. Without these, a row that the change leaves as it was is drawn again, and its handlers
// taken off and put back: in a list of a thousand options, a thousand rows for each step of the
// highlight. Compared by what they draw, only the rows that change are drawn, two for a step.

// `object`, not a record, so that the interfaces of a framework's attributes are props too.
type Props = object;

function values(props: Props): Readonly<Record<string, unknown>> {
  return props as Readonly<Record<string, unknown>>;
}

/**
 * Whether two sets of the props that a Zag machine gives one item draw the same: the same
 * attributes, and a handler wherever the other has one. Zag makes the handlers anew each time,
 * but they close over nothing that the item's attributes do not show (its value, whether it is
 * disabled, highlighted or chosen) and send to the machine, which stays the same, so the earlier
 * ones do what the later ones would.
 */
export function sameItemProps(a: Props, b: Props): boolean {
  if (a === b) return true;
  const before = values(a);
  const after = values(b);
  // Loops rather than `Object.keys` and `every`: a list of a thousand rows compares them all on
  // each step of the highlight, and what it costs is what these save.
  let count = 0;
  for (const key in before) {
    count += 1;
    const was = before[key];
    const is = after[key];
    if (was === is) {
      if (was === undefined && !(key in after)) return false;
      continue;
    }
    if (typeof was === "function" && typeof is === "function") continue;
    if (!Object.is(was, is)) return false;
  }
  for (const _ in after) count -= 1;
  return count === 0;
}

function isPlainObject(value: unknown): value is Props {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Whether a row drawn with props `a` draws the same with `b`: each prop the same, where an
 * object, such as the props Zag gives one of the row's parts or the option the row shows, is
 * compared by `sameItemProps`. For a row whose props are what it draws, with no handler of its
 * own: a function in them is taken to do the same as the one before it.
 */
export function sameRowProps(a: Props, b: Props): boolean {
  if (a === b) return true;
  const before = values(a);
  const after = values(b);
  let count = 0;
  for (const key in before) {
    count += 1;
    const was = before[key];
    const is = after[key];
    if (was === is) {
      if (was === undefined && !(key in after)) return false;
      continue;
    }
    if (isPlainObject(was) && isPlainObject(is) && sameItemProps(was, is)) continue;
    if (!Object.is(was, is)) return false;
  }
  for (const _ in after) count -= 1;
  return count === 0;
}

/**
 * For a framework that compares what a row is given by identity: hands back the props last given
 * under `key` for as long as the next ones draw the same (`sameItemProps`), so the row's
 * attributes and handlers stay as they are. One cache for one list, kept while the list is.
 *
 * With `limit`, for a list whose rows come and go, it keeps the props of that many keys, the
 * ones asked for last, and forgets the rest: a row drawn again after that is given new props,
 * as a row drawn for the first time is. The limit has to hold every key of one draw, or each
 * draw would forget props it is about to ask for (`VIRTUAL_ROW_PROPS_KEPT`).
 */
export function createItemPropsCache(
  limit?: number,
): <T extends Props>(key: string, props: T) => T {
  const last = new Map<string, Props>();
  return <T extends Props>(key: string, props: T): T => {
    const before = last.get(key) as T | undefined;
    const kept = before !== undefined && sameItemProps(before, props) ? before : props;
    if (limit === undefined) {
      if (kept !== before) last.set(key, kept);
      return kept;
    }
    // A map keeps its keys in the order they were added, so the first is the one asked for
    // longest ago once a key that is asked for again is added again.
    last.delete(key);
    last.set(key, kept);
    if (last.size > limit) {
      for (const oldest of last.keys()) {
        last.delete(oldest);
        break;
      }
    }
    return kept;
  };
}
