// Recorded cases: what an agent sends, what a person does, and what should follow. Each case is
// a stream of A2UI messages, the person's steps, the actions the agent should get back, the
// values the data model should hold, and what a person meets on screen, as roles, names and
// states. The browser tests (test/cases.test.tsx) replay every case through A2UI's renderer with
// the xds catalogs and check each of those; the preview draws the streams, and the A2UI consumer
// check compares the preview of the published packages with this one's.
//
// The cases test xds's implementations, not the renderer: between them they draw every
// component of the catalogs, bind every kind of value a person changes, and send every kind of
// action.
//
// The cases themselves are data, a file each in a2ui/cases, so that a client that gets the
// extension replays the same streams: `mise run tokens` writes them into ./generated/cases.ts.
// This file holds what a case is.

/** An element a person finds by its role and accessible name. */
export type Target = { role: string; name: string; exact?: boolean };

export type Step =
  /** Presses an element. */
  | { click: Target }
  /** Presses the visible text of a label, as a person presses a switch or a radio button. */
  | { clickText: string }
  /**
   * Presses a checkbox that has a name and no visible label, such as the one that selects a
   * table's row: its box is drawn over the native input, which is what has the role.
   */
  | { check: Target }
  /** Types into a field after clearing it. */
  | { fill: Target; text: string }
  /** Presses a key, such as `Enter` or `Escape`. */
  | { press: string }
  /** Rests the pointer on an element. */
  | { hover: Target }
  /** Checks what is on screen between two steps, such as a dialog that the next one closes. */
  | { see: Expected };

/** What a person should meet on screen, and in which state. */
export type Expected = Target & {
  value?: string;
  checked?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  selected?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  /** The element is not on screen at all. */
  absent?: true;
};

export type Case = {
  name: string;
  title: string;
  /** What the case shows, for the preview. */
  description: string;
  /** What the agent sends, in order. */
  messages: readonly Record<string, unknown>[];
  /** On screen once the stream is drawn. */
  screen: readonly Expected[];
  steps: readonly Step[];
  /** On screen after the steps. */
  after?: readonly Expected[];
  /** The actions the agent receives, in order: their names and contexts. */
  actions: readonly { name: string; context?: Record<string, unknown> }[];
  /** Values the data model holds after the steps, by path. */
  data?: Readonly<Record<string, unknown>>;
  /**
   * Draws the basic catalog with xds (`xdsBasicCatalog`) in place of A2UI's own components: the
   * stream of an agent that knows only the basic catalog.
   */
  xdsBasic?: true;
};

export { CASES } from "./generated/cases.ts";
