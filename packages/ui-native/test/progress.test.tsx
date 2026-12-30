// What says how far something is: a bar with a value and without one, and the files of an upload.

import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, within } from "@testing-library/react-native";
import { useState } from "react";
import {
  AccessibilityInfo,
  I18nManager,
  Platform,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { AcmeTheme, Button, FileUpload, ProgressBar, type UploadFile } from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { show } from "./said.tsx";

type Drawn = {
  props: { style?: StyleProp<ViewStyle> };
  children: (Drawn | string)[] | null;
};

const styleOf = (view: { props: Record<string, unknown> }) =>
  StyleSheet.flatten(view.props.style as StyleProp<ViewStyle>) ?? {};

/** What is drawn in the bar of a name: its fill, and what holds it, from the outermost in. */
const inBar = (name: string) => {
  const drawn: { props: Record<string, unknown> }[] = [];
  const visit = (node: Drawn | string | null) => {
    if (node === null || typeof node === "string") return;
    drawn.push(node);
    for (const child of node.children ?? []) visit(child);
  };
  for (const child of screen.getByRole("progressbar", { name }).children) {
    visit(child as unknown as Drawn);
  }
  return drawn;
};

/** The fill of the bar of a name: what is drawn in it last. */
const fillOf = (name: string) => styleOf(inBar(name).at(-1) ?? { props: {} });

/** Gives the bar of a name a width: a part of it moves by points. */
async function layOut(name: string, width: number) {
  const [room] = screen.getByRole("progressbar", { name }).children;
  if (room === undefined || typeof room === "string") throw new Error("the bar draws nothing");
  await fireEvent(room, "layout", { nativeEvent: { layout: { width, height: 4 } } });
}

const movedTo = (name: string) =>
  inBar(name).flatMap((view) => (styleOf(view).transform ?? []) as { translateX: number }[]);

describe("ProgressBar", () => {
  test("a bar with a value says its percentage", async () => {
    await show(<ProgressBar label="Upload" value={0.6} />, DEFAULT_LABELS);
    const bar = screen.getByRole("progressbar", { name: "Upload" });
    expect(bar.props).toMatchObject({ "aria-valuemin": 0, "aria-valuemax": 100 });
    expect(bar.props["aria-valuenow"]).toBe(60);
    expect(fillOf("Upload").width).toBe("60%");
    expect(movedTo("Upload")).toEqual([]);
  });

  // behavior: ProgressBar.showsUnknownLength
  test("without a value a part of the bar goes across it, and no percentage is said", async () => {
    await show(<ProgressBar label="Search" />, DEFAULT_LABELS);
    const bar = screen.getByRole("progressbar", { name: "Search" });
    expect(bar.props["aria-valuenow"]).toBeUndefined();
    expect(bar.props.accessibilityValue).toBeUndefined();
    const width = 200;
    await layOut("Search", width);
    expect(fillOf("Search").width).toBe("40%");
    // It comes in from before the start, by its own width.
    expect(movedTo("Search")).toEqual([{ translateX: -width * 0.4 }]);
  });

  test("from right to left it comes in on the right", async () => {
    const direction = jest.replaceProperty(I18nManager, "isRTL", true);
    await show(<ProgressBar label="Search" />, DEFAULT_LABELS);
    await layOut("Search", 200);
    expect(movedTo("Search")).toEqual([{ translateX: 80 }]);
    direction.restore();
  });

  test("with less motion nothing goes across: the whole bar has a paler fill", async () => {
    await show(
      <AcmeTheme motion="reduced">
        <ProgressBar label="Search" />
      </AcmeTheme>,
      DEFAULT_LABELS,
    );
    expect(movedTo("Search")).toEqual([]);
    expect(fillOf("Search")).toMatchObject({ width: "100%", opacity: 0.5 });
  });
});

const STEPS: readonly (readonly UploadFile[])[] = [
  [
    { name: "report.pdf", size: 120, status: "uploading" },
    { name: "chart.png", size: 60, status: "uploading", progress: 0.4 },
  ],
  [
    { name: "report.pdf", size: 120, status: "uploading", progress: 0.25 },
    { name: "chart.png", size: 60, status: "failed", error: "The server is full." },
  ],
  [
    { name: "report.pdf", size: 120, status: "uploaded" },
    { name: "chart.png", size: 60, status: "failed" },
  ],
];

function Uploads() {
  const [step, setStep] = useState(0);
  const [taken, setTaken] = useState<UploadFile[] | undefined>(undefined);
  return (
    <>
      <FileUpload
        label="Documents"
        multiple
        files={taken ?? STEPS[step] ?? []}
        onFilesChange={setTaken}
      />
      <Button label="Go on" onPress={() => setStep(step + 1)} />
    </>
  );
}

/** The row of a file: what is drawn around its name that says it is one of a list. */
const row = (name: string) => {
  let view = screen.getByText(name).parent;
  while (view && view.props.role !== "listitem") view = view.parent;
  if (!view) throw new Error(`no row of ${name}`);
  return view;
};

describe("FileUpload", () => {
  // behavior: FileUpload.showsUploads
  test("each file shows how far its upload is, that it is there, or what went wrong", async () => {
    const announced = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    announced.mockClear();
    await show(<Uploads />, DEFAULT_LABELS);
    const bar = (name: string) => within(row(name)).queryByRole("progressbar", { name });
    const goOn = () => fireEvent.press(screen.getByRole("button", { name: "Go on" }));
    expect(bar("report.pdf")).toBeTruthy();
    expect(bar("report.pdf")?.props["aria-valuenow"]).toBeUndefined();
    expect(bar("chart.png")?.props["aria-valuenow"]).toBe(40);

    const [before, remove] = [
      row("report.pdf"),
      screen.getByRole("button", { name: "Remove report.pdf" }),
    ];
    await goOn();
    // The row is the one it was, and so a screen reader stays in it.
    expect(row("report.pdf")).toBe(before);
    expect(screen.getByRole("button", { name: "Remove report.pdf" })).toBe(remove);
    expect(bar("report.pdf")?.props["aria-valuenow"]).toBe(25);
    expect(bar("chart.png")).toBeNull();
    const failure = within(row("chart.png")).getByText("The server is full.");
    expect(failure.parent?.props["aria-live"]).toBe("polite");
    if (Platform.OS === "ios") expect(announced).toHaveBeenCalledWith("The server is full.");

    await goOn();
    expect(bar("report.pdf")).toBeNull();
    expect(within(row("report.pdf")).getByLabelText("Success")).toBeTruthy();
    expect(within(row("chart.png")).getByText("Error")).toBeTruthy();
    // The person takes the file out as any other.
    await fireEvent.press(screen.getByRole("button", { name: "Remove chart.png" }));
    expect(screen.queryByText("chart.png")).toBeNull();
    expect(row("report.pdf")).toBeTruthy();
  });
});
