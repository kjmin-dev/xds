/** What a haptic cue is for: a choice passed, something taken in hand, something done. */
export type HapticKind = "selection" | "impactLight" | "notificationSuccess";

/** The part of `expo-haptics` the components use. */
export type HapticEngine = {
  selectionAsync?: () => Promise<void>;
  impactAsync?: (style: string) => Promise<void>;
  notificationAsync?: (type: string) => Promise<void>;
  performAndroidHapticsAsync?: (type: string) => Promise<void>;
};

/**
 * Android's own feedback for each kind. It follows the system's touch feedback setting and each
 * phone's own tuning, where the calls named as iOS names them vibrate for a fixed time.
 */
const ANDROID: Record<HapticKind, string> = {
  selection: "segment-tick",
  impactLight: "context-click",
  notificationSuccess: "confirm",
};

/** Plays a cue on an engine, the way the platform `os` does. */
export function playHaptic(
  engine: HapticEngine,
  kind: HapticKind,
  os: string,
): Promise<void> | undefined {
  if (os === "android" && engine.performAndroidHapticsAsync) {
    return engine.performAndroidHapticsAsync(ANDROID[kind]);
  }
  switch (kind) {
    case "selection":
      return engine.selectionAsync?.();
    case "impactLight":
      return engine.impactAsync?.("light");
    case "notificationSuccess":
      return engine.notificationAsync?.("success");
  }
}
