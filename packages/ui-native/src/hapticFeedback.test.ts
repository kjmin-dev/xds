import assert from "node:assert/strict";
import { test } from "node:test";
import { type HapticKind, playHaptic } from "./hapticFeedback.ts";

const KINDS: HapticKind[] = ["selection", "impactLight", "notificationSuccess"];

function played(os: string, android = true): string[] {
  const calls: string[] = [];
  const call = (name: string) => (kind?: string) => {
    calls.push(kind === undefined ? name : `${name} ${kind}`);
    return Promise.resolve();
  };
  for (const kind of KINDS) {
    void playHaptic(
      {
        selectionAsync: call("selection"),
        impactAsync: call("impact"),
        notificationAsync: call("notification"),
        ...(android && { performAndroidHapticsAsync: call("android") }),
      },
      kind,
      os,
    );
  }
  return calls;
}

test("each kind is a feedback of its own, the platform's for that purpose", () => {
  const ios = ["selection", "impact light", "notification success"];
  assert.deepEqual(played("ios"), ios);
  assert.deepEqual(played("android"), [
    "android segment-tick",
    "android context-click",
    "android confirm",
  ]);
  // An expo-haptics from before it had Android's own.
  assert.deepEqual(played("android", false), ios);
});
