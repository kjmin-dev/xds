export type HapticKind = "selection" | "impactLight" | "notificationSuccess";

type ExpoHapticsModule = {
  selectionAsync?: () => Promise<void>;
  impactAsync?: (style: string) => Promise<void>;
  notificationAsync?: (type: string) => Promise<void>;
  ImpactFeedbackStyle?: { Light?: string };
  NotificationFeedbackType?: { Success?: string };
};

declare const require: ((id: string) => unknown) | undefined;

let cachedModule: ExpoHapticsModule | null | undefined;

function loadHaptics(): ExpoHapticsModule | null {
  if (cachedModule !== undefined) return cachedModule;
  if (typeof require !== "function") {
    cachedModule = null;
    return cachedModule;
  }
  try {
    // Optional peer: apps without expo-haptics silently no-op.
    cachedModule = require("expo-haptics") as ExpoHapticsModule;
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

/**
 * Triggers a semantic haptic cue when `expo-haptics` is installed, or no-ops gracefully
 * when it is absent or unsupported (such as on web or simulators).
 */
export function triggerHaptic(kind: HapticKind): void {
  const mod = loadHaptics();
  if (!mod) return;
  try {
    if (kind === "selection") {
      void mod.selectionAsync?.()?.catch(() => {});
    } else if (kind === "impactLight") {
      const style = mod.ImpactFeedbackStyle?.Light ?? "light";
      void mod.impactAsync?.(style)?.catch(() => {});
    } else if (kind === "notificationSuccess") {
      const type = mod.NotificationFeedbackType?.Success ?? "success";
      void mod.notificationAsync?.(type)?.catch(() => {});
    }
  } catch {
    // Haptics are best-effort feedback and must never throw.
  }
}
