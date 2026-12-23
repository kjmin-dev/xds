import { Platform } from "react-native";
import { type HapticEngine, type HapticKind, playHaptic } from "./hapticFeedback.ts";

export type { HapticKind };

declare const require: ((id: string) => unknown) | undefined;

let engine: HapticEngine | null | undefined;

function loadEngine(): HapticEngine | null {
  if (engine !== undefined) return engine;
  try {
    // An optional peer: an app without expo-haptics has no haptics, and no error.
    engine = typeof require === "function" ? (require("expo-haptics") as HapticEngine) : null;
  } catch {
    engine = null;
  }
  return engine;
}

/**
 * Triggers a semantic haptic cue when `expo-haptics` is installed, or no-ops gracefully
 * when it is absent or unsupported (such as on web or simulators).
 */
export function triggerHaptic(kind: HapticKind): void {
  const loaded = loadEngine();
  if (!loaded) return;
  try {
    void playHaptic(loaded, kind, Platform.OS)?.catch(() => {});
  } catch {
    // Haptics are best-effort feedback and must never throw.
  }
}
