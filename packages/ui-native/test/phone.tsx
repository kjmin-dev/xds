// A phone's windows, for tests of what covers the screen: which are on it, and which iOS refused.
// A test file that uses it draws React Native's own Modal and not its preset's, with a `jest.mock`
// of its own, since when a window leaves the screen is what counts.

import { beforeEach, jest } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { Platform } from "react-native";

export type Host = {
  type: string;
  props: Record<string, unknown>;
  children: readonly (Host | string)[] | null;
};

/** The windows over the screen, by the name React Native gives them, from the outermost in. */
export function windows() {
  const found: { id: unknown; host: Host; inside: unknown[] }[] = [];
  const visit = (node: Host | string, inside: unknown[]) => {
    if (typeof node === "string") return;
    const id = node.type.includes("ModalHostView") ? node.props.identifier : undefined;
    if (id !== undefined) found.push({ id, host: node, inside });
    for (const child of node.children ?? [])
      visit(child, id === undefined ? inside : [...inside, id]);
  };
  const drawn = screen.toJSON() as Host | Host[] | null;
  for (const root of drawn === null ? [] : [drawn].flat()) visit(root, []);
  return found;
}

/**
 * What the phone does with the windows. `RCTModalHostViewComponentView` presents each from the
 * view controller it is in, which UIKit refuses while that one presents another, also one that is
 * fading out; it does not try again, and tells of neither. A window that goes tells React Native
 * once it is gone, and only one whose view is still there. On Android a window opens over whatever
 * is open, and goes with its view.
 */
export const phone = {
  presented: [] as unknown[],
  refused: [] as unknown[],
  /** The windows that fade, with the frames that each still takes to be gone. */
  fading: new Map<unknown, number>(),
};

/** UIKit takes about a third of a second for a window that fades. */
const FADE = 20;

export async function frame() {
  const now = windows();
  const ios = Platform.OS === "ios";
  const stays = (id: unknown) =>
    now.some((window) => window.id === id && window.host.props.visible !== false);
  const gone = phone.presented.filter((id) => {
    if (stays(id)) return false;
    const left = ios ? (phone.fading.get(id) ?? 0) : 0;
    if (left > 0) phone.fading.set(id, left - 1);
    return left === 0;
  });
  phone.presented = phone.presented.filter((id) => !gone.includes(id));
  await act(async () => {
    if (ios) for (const { id, host } of now) if (gone.includes(id)) call(host, "onDismiss");
    for (const { id, host, inside } of now) {
      if (host.props.visible === false || isUp(id) || phone.refused.includes(id)) continue;
      const beside = phone.presented.filter((other) => !inside.includes(other));
      if (ios && beside.length > 0) {
        phone.refused.push(id);
        continue;
      }
      phone.presented.push(id);
      if (host.props.animationType === "fade") phone.fading.set(id, FADE);
      call(host, "onShow");
      layOut(host);
    }
    jest.advanceTimersByTime(16);
  });
}

const isUp = (id: unknown) => phone.presented.includes(id);

export function call(host: Host, event: string) {
  (host.props[event] as ((event: object) => void) | undefined)?.({ nativeEvent: {} });
}

/** Gives every view of a window that asks for it a size, as the first layout does. */
function layOut(host: Host) {
  const layout = { x: 0, y: 0, width: 374, height: 300 };
  (host.props.onLayout as ((event: object) => void) | undefined)?.({ nativeEvent: { layout } });
  for (const child of host.children ?? []) if (typeof child !== "string") layOut(child);
}

export async function frames(count = 90) {
  for (let i = 0; i < count; i++) await frame();
}

export const finger = () =>
  userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });

/** Presses as a finger does, down and then up, and lets a few frames pass. */
export async function press(name: string) {
  await finger().press(screen.getByText(name));
}

/** Whether the window that holds `text` is on the screen. */
export function isOnScreen(text: string): boolean {
  const holds = (node: Host | string): boolean =>
    typeof node === "string" ? node === text : (node.children ?? []).some(holds);
  return windows().some(({ id, host }) => isUp(id) && holds(host));
}

beforeEach(() => {
  phone.presented = [];
  phone.refused = [];
  phone.fading.clear();
});
