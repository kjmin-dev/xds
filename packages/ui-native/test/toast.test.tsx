import { expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { useState } from "react";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import { type QueuedToast, Toast, ToastQueue, type ToastTone, useColors } from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { settle, show } from "./said.tsx";

const TONES = ["info", "success", "warning", "danger"] as const;
const SIGNS = "i✓!×";
const nothing = () => {};

/** The sign of the toast's mark and its color. A screen reader does not find it. */
function mark(): { sign: string; color: unknown } | undefined {
  const drawn = screen.queryAllByText(/^.$/, { includeHiddenElements: true });
  for (const { children, parent } of drawn) {
    const [sign] = children;
    if (typeof sign !== "string" || !SIGNS.includes(sign)) continue;
    expect(screen.queryByText(sign)).toBeNull();
    const style = StyleSheet.flatten(parent?.props.style as StyleProp<ViewStyle>);
    return { sign, color: style?.backgroundColor };
  }
  return undefined;
}

// behavior: Toast.marksTone
test("each tone puts a mark of its own shape and color before the message", async () => {
  let colors: ReturnType<typeof useColors> | undefined;
  function Shown({ tone }: { tone?: ToastTone }) {
    colors = useColors();
    return <Toast open onClose={nothing} message="The draft was deleted." tone={tone} />;
  }
  await show(<Shown />, DEFAULT_LABELS);
  await settle();
  expect(mark()).toBeUndefined();
  await screen.unmount();
  const seen: ReturnType<typeof mark>[] = [];
  for (const tone of TONES) {
    await show(<Shown tone={tone} />, DEFAULT_LABELS);
    await settle();
    seen.push(mark());
    const drawn = JSON.stringify(screen.toJSON());
    expect(drawn.indexOf(`"${mark()?.sign}"`)).toBeLessThan(drawn.indexOf("The draft was"));
    await screen.unmount();
  }
  expect(seen).toEqual([
    { sign: "i", color: colors?.toastInfo },
    { sign: "✓", color: colors?.toastSuccess },
    { sign: "!", color: colors?.toastWarning },
    { sign: "×", color: colors?.toastDanger },
  ]);
});

test("a queue shows each toast with its own tone", async () => {
  function Queue() {
    const [toasts, setToasts] = useState<readonly QueuedToast[]>([
      { id: 1, message: "Saved.", tone: "success", duration: 1000 },
      { id: 2, message: "Not sent.", tone: "danger", duration: 1000 },
    ]);
    return (
      <ToastQueue
        toasts={toasts}
        onClose={(id) => setToasts((left) => left.filter((toast) => toast.id !== id))}
      />
    );
  }
  const wait = (time: number) =>
    act(async () => {
      jest.advanceTimersByTime(time);
    });
  await show(<Queue />, DEFAULT_LABELS);
  await wait(600);
  expect(screen.getByText("Saved.")).toBeTruthy();
  expect(mark()?.sign).toBe("✓");
  await wait(1000);
  await wait(1000);
  expect(screen.getByText("Not sent.")).toBeTruthy();
  expect(mark()?.sign).toBe("×");
});
