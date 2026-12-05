/** An action a screen reader offers on a control, as React Native's `accessibilityActions` lists it. */
export type TriggerAction = { name: string; label?: string | undefined };

// React Native's name for the action a screen reader offers in place of a long press: TalkBack's
// double tap and hold, and an entry of VoiceOver's actions on iOS, which has no such gesture.
const LONG_PRESS = "longpress";

/**
 * The actions of a control that opens a menu when it is held: its own, and the one that opens
 * the menu, named as the menu is. A long press is a gesture a screen reader does not pass on, so
 * without the action the menu could not be opened with one.
 */
export function contextMenuActions(
  label: string,
  own: readonly TriggerAction[] = [],
): TriggerAction[] {
  return [...own.filter((action) => action.name !== LONG_PRESS), { name: LONG_PRESS, label }];
}

/** Whether the action a screen reader performed is the one that opens the menu. */
export function opensContextMenu(actionName: string): boolean {
  return actionName === LONG_PRESS;
}
