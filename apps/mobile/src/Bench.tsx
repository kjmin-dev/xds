import { heart, search } from "@acme/tokens/icons";
// The cases of the `/bench` screen. Each one draws a screen of the library's components, changes
// it on a schedule, and times every render and commit that follows. The functions that drive a
// case and keep its clock opt out of React Compiler (`"use no memo"`): they read the time while
// they render, and they stand for the same thing whether the compiler is on or off.
import {
  Accordion,
  type AccordionItem,
  Avatar,
  Badge,
  Button,
  Chip,
  DatePicker,
  IconButton,
  type IsoDate,
  ListRow,
  Select,
  Switch,
  Table,
  Text,
  themed,
  useColors,
} from "@acme/ui-native";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text as NativeText,
  View,
} from "react-native";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

/** How long a case waits after it is drawn, so that mounting is over before it measures. */
const SETTLE_MS = 800;

type Result = Record<string, unknown>;
type CaseProps = { compiled: boolean; onResult: (result: Result) => void };

const CASES: Record<string, (props: CaseProps) => ReactNode> = {
  rerender: Rerender,
  accordion: AccordionCase,
  select: SelectCase,
  calendar: CalendarCase,
  table: TableCase,
};

export function Bench({ name, compiled }: { name: string | undefined; compiled: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const [report, setReport] = useState<string>();
  const Case = name === undefined ? undefined : CASES[name];
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.backgroundBase }]}>
      {report !== undefined || !Case ? (
        <NativeText selectable style={[styles.report, { color: colors.textPrimary }]}>
          {report ?? `/bench?case=${Object.keys(CASES).join(" | ")}`}
        </NativeText>
      ) : (
        <Case
          compiled={compiled}
          onResult={(result) => {
            const line = `XDS_BENCH ${JSON.stringify({ case: name, app: compiled ? "compiled" : "plain", ...result })}`;
            console.log(line);
            setReport(line);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const round = (ms: number) => Math.round(ms * 100) / 100;

/** The middle, the slow end and the sum of some times, in milliseconds. */
function summary(samples: readonly number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (share: number) => round(sorted[Math.ceil(sorted.length * share) - 1] ?? 0);
  return {
    n: sorted.length,
    medianMs: at(0.5),
    p90Ms: at(0.9),
    maxMs: at(1),
    totalMs: round(sorted.reduce((sum, ms) => sum + ms, 0)),
  };
}

/** The gaps between frames: how long the slow ones were, and how many frames they cost. */
function frames(gaps: readonly number[]) {
  const sorted = [...gaps].sort((a, b) => a - b);
  // The display's own interval, whatever its rate: most frames arrive on time.
  const frame = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const missed = gaps.reduce((sum, gap) => sum + Math.max(0, Math.round(gap / frame) - 1), 0);
  return {
    frames: gaps.length,
    frameMs: round(frame),
    p99Ms: round(sorted[Math.ceil(sorted.length * 0.99) - 1] ?? 0),
    maxMs: round(sorted.at(-1) ?? 0),
    missed: frame > 0 ? missed : 0,
  };
}

/**
 * Times what is inside it: from the start of its own render to its layout effect, which runs
 * once every component inside has rendered and React has committed the result.
 */
function Timed({ onCommit, children }: { onCommit: (ms: number) => void; children: ReactNode }) {
  "use no memo";
  // oxlint-disable-next-line react/purity -- the time the render starts at is what this measures
  const start = performance.now();
  useLayoutEffect(() => {
    onCommit(performance.now() - start);
  });
  return children;
}

/** Counts from 0 to `steps`, one step every `stepMs` once the screen has settled. */
function useSteps(steps: number, stepMs: number, onDone: () => void): number {
  "use no memo";
  const [step, setStep] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (step === steps) {
      // After the last step's commit has been timed.
      const timer = setTimeout(() => done.current(), stepMs);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setStep(step + 1), step === 0 ? SETTLE_MS : stepMs);
    return () => clearTimeout(timer);
  }, [step, steps, stepMs]);
  return step;
}

/** The gaps between the frames the JavaScript thread is given, while the case is drawn. */
function useScriptFrames(): { current: number[] } {
  "use no memo";
  const gaps = useRef<number[]>([]);
  useEffect(() => {
    let last: number | undefined;
    let frame = requestAnimationFrame(function sample(now) {
      if (last !== undefined) gaps.current.push(now - last);
      last = now;
      frame = requestAnimationFrame(sample);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return gaps;
}

// ---------------------------------------------------------------- rerender

const ROWS = Array.from({ length: 40 }, (_, index) => index);
const RERENDERS = 100;

/**
 * A screen of 40 rows, some 280 components, whose owner renders again 100 times with one number
 * changed. Nothing else on the screen changes, so the time is what a render that changes nothing
 * costs: `plain` as an app without React Compiler writes it, with a new function and a new
 * element for every prop each time, and `compiled` as React Compiler leaves the same source.
 */
function Rerender({ compiled, onResult }: CaseProps) {
  "use no memo";
  const commits = useRef<number[]>([]);
  const tick = useSteps(RERENDERS, 50, () => {
    const [mount = 0, ...updates] = commits.current;
    onResult({ mountMs: round(mount), update: summary(updates) });
  });
  const Screen = compiled ? CompiledScreen : PlainScreen;
  return (
    <Timed onCommit={(ms) => commits.current.push(ms)}>
      <Screen tick={tick} />
    </Timed>
  );
}

function PlainScreen({ tick }: { tick: number }) {
  "use no memo";
  const styles = useStyles();
  const [opened, setOpened] = useState(-1);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text variant="heading">{`Render ${tick}, opened ${opened}`}</Text>
      {ROWS.map((index) => (
        <PlainRow key={index} index={index} onOpen={() => setOpened(index)} />
      ))}
    </ScrollView>
  );
}

function PlainRow({ index, onOpen }: { index: number; onOpen: () => void }) {
  "use no memo";
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <ListRow
        title={`Report ${index + 1}`}
        description="Updated today"
        leading={<Avatar name="Ada Lovelace" size="sm" />}
        trailing={<Switch checked={index % 2 === 0} onChange={() => onOpen()} label="Notify" />}
        onPress={() => onOpen()}
      />
      <View style={styles.actions}>
        <Button variant="primary" size="sm" label="Open" iconStart={search} onPress={onOpen} />
        <Button size="sm" label="Share" onPress={() => onOpen()} />
        <IconButton icon={heart} label="Like" variant="ghost" size="sm" onPress={() => onOpen()} />
        <Badge tone="accent" label="New" />
        <Chip label="Filter" selected={index % 3 === 0} onPress={() => onOpen()} />
      </View>
    </View>
  );
}

// The same source as PlainScreen and PlainRow, without the directive that opts them out.

function CompiledScreen({ tick }: { tick: number }) {
  const styles = useStyles();
  const [opened, setOpened] = useState(-1);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text variant="heading">{`Render ${tick}, opened ${opened}`}</Text>
      {ROWS.map((index) => (
        <CompiledRow key={index} index={index} onOpen={() => setOpened(index)} />
      ))}
    </ScrollView>
  );
}

function CompiledRow({ index, onOpen }: { index: number; onOpen: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <ListRow
        title={`Report ${index + 1}`}
        description="Updated today"
        leading={<Avatar name="Ada Lovelace" size="sm" />}
        trailing={<Switch checked={index % 2 === 0} onChange={() => onOpen()} label="Notify" />}
        onPress={() => onOpen()}
      />
      <View style={styles.actions}>
        <Button variant="primary" size="sm" label="Open" iconStart={search} onPress={onOpen} />
        <Button size="sm" label="Share" onPress={() => onOpen()} />
        <IconButton icon={heart} label="Like" variant="ghost" size="sm" onPress={() => onOpen()} />
        <Badge tone="accent" label="New" />
        <Chip label="Filter" selected={index % 3 === 0} onPress={() => onOpen()} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- accordion

const SETTINGS = Array.from({ length: 6 }, (_, index) => index);

function AccordionBody() {
  const [on, setOn] = useState(true);
  return (
    <View>
      {SETTINGS.map((index) => (
        <ListRow
          key={index}
          title={`Setting ${index + 1}`}
          description="Applies to this device"
          trailing={<Switch checked={on} onChange={setOn} label="On" />}
        />
      ))}
    </View>
  );
}

const ACCORDION_ITEMS: AccordionItem<string>[] = Array.from({ length: 24 }, (_, index) => ({
  value: `item-${index}`,
  title: `Section ${index + 1}`,
  description: "Six settings",
  content: <AccordionBody />,
}));

/** How many items the case opens, closes and opens again. */
const OPENED = 12;

/**
 * An accordion of 24 items, each with six rows in its body. Twelve are opened one by one, closed
 * one by one, and opened again: the time to draw the accordion, the time of each change, and the
 * frames the JavaScript thread got while the bodies moved.
 */
function AccordionCase({ onResult }: CaseProps) {
  "use no memo";
  const commits = useRef<number[]>([]);
  const gaps = useScriptFrames();
  // Longer than the animation, so each change is drawn on its own.
  const step = useSteps(OPENED * 3, 300, () => {
    const [mount = 0, ...changes] = commits.current;
    onResult({
      mountMs: round(mount),
      firstOpen: summary(changes.slice(0, OPENED)),
      close: summary(changes.slice(OPENED, OPENED * 2)),
      reopen: summary(changes.slice(OPENED * 2)),
      scriptFrames: frames(gaps.current),
    });
  });
  // Steps 1 to 12 open one more item each, 13 to 24 close one more, 25 to 36 open again.
  const open = step <= OPENED ? step : step <= OPENED * 2 ? OPENED * 2 - step : step - OPENED * 2;
  const expanded = ACCORDION_ITEMS.slice(0, open).map((item) => item.value);
  return (
    <ScrollView>
      <Timed onCommit={(ms) => commits.current.push(ms)}>
        <Accordion items={ACCORDION_ITEMS} expanded={expanded} onChange={ignore} multiple />
      </Timed>
    </ScrollView>
  );
}

const ignore = () => {};

// ---------------------------------------------------------------- select

const OPTIONS = Array.from({ length: 300 }, (_, index) => ({
  value: `option-${index}`,
  label: `Option ${index + 1}`,
}));

/** How long the frames are sampled for after the list opens: the sheet's way in, and some more. */
const OPENING_MS = 1500;

/**
 * A select with 300 options. Closed, its owner renders again 100 times: what the options cost
 * while nobody sees them. Then it is drawn open: the time to render its list, and the frames the
 * UI thread got while the sheet came in over it.
 */
function SelectCase({ onResult }: CaseProps) {
  "use no memo";
  const commits = useRef<number[]>([]);
  const samples = useSharedValue<number[]>([]);
  // The time the sampling ends at, on the UI thread's clock; 0 while it has not started.
  const until = useSharedValue(0);
  const sampling = useSharedValue(false);
  const finish = (gaps: number[]) => {
    const [, ...rest] = commits.current;
    onResult({
      closedUpdate: summary(rest.slice(0, RERENDERS)),
      openMs: round(rest[RERENDERS] ?? 0),
      uiFrames: frames(gaps),
    });
  };
  useFrameCallback(({ timestamp, timeSincePreviousFrame }) => {
    if (!sampling.get() || timeSincePreviousFrame === null) return;
    // The first gap counts too: it is the one that drawing the list makes long.
    if (until.get() === 0) until.set(timestamp + OPENING_MS);
    samples.modify((values) => {
      "worklet";
      values.push(timeSincePreviousFrame);
      return values;
    });
    if (timestamp >= until.get()) {
      sampling.set(false);
      scheduleOnRN(finish, samples.get());
    }
  });
  // One more step than the renders while closed: the last one opens the list.
  const step = useSteps(RERENDERS + 1, 50, ignore);
  const open = step === RERENDERS + 1;
  useLayoutEffect(() => {
    if (open) sampling.set(true);
  }, [open, sampling]);
  const styles = useStyles();
  return (
    <View style={styles.page}>
      <Timed onCommit={(ms) => commits.current.push(ms)}>
        <Select
          // Another select, so that it is drawn open from the start.
          key={open ? "open" : "closed"}
          label="Option"
          options={OPTIONS}
          value="option-3"
          onChange={ignore}
          defaultOpen={open}
        />
      </Timed>
    </View>
  );
}

// ---------------------------------------------------------------- table

const FILES = Array.from({ length: 1000 }, (_, index) => ({
  id: `file-${index}`,
  cells: [`Report ${index + 1}`, "Ada Lovelace", `${(index * 37) % 900} KB`],
}));
const FILE_COLUMNS = [
  { key: "name", label: "Name" },
  { key: "owner", label: "Owner" },
  { key: "size", label: "Size", align: "end" as const },
];
const SELECTIONS = 20;
/** The page is scrolled as flings do, some 1,500 points in a third of a second, one after another. */
const SCROLL_MS = 350;
const SCROLLS = 30;

/**
 * A table of 1,000 rows in a page. Its rows are selected one by one: the time to draw it, and the
 * time of each change. Then the page is scrolled to its end: the frames the JavaScript thread got
 * meanwhile, with the other rows to draw.
 */
function TableCase({ onResult }: CaseProps) {
  "use no memo";
  const commits = useRef<number[]>([]);
  const page = useRef<ScrollViewInstance>(null);
  const height = useRef(0);
  const gaps = useScriptFrames();
  const selected = useSteps(SELECTIONS, 50, () => {
    const [mount = 0, ...changes] = commits.current;
    const settled = gaps.current.length;
    let move = 0;
    const timer = setInterval(() => {
      move += 1;
      if (move <= SCROLLS) {
        page.current?.scrollTo({ y: (height.current * move) / SCROLLS, animated: true });
        return;
      }
      clearInterval(timer);
      onResult({
        mountMs: round(mount),
        select: summary(changes),
        scriptFrames: frames(gaps.current.slice(settled)),
      });
    }, SCROLL_MS);
  });
  const styles = useStyles();
  return (
    <ScrollView
      ref={page}
      contentContainerStyle={styles.page}
      onContentSizeChange={(_, size) => {
        height.current = size;
      }}
    >
      <Timed onCommit={(ms) => commits.current.push(ms)}>
        <Table
          label="Files"
          columns={FILE_COLUMNS}
          rows={FILES}
          selectable
          selectedRows={FILES.slice(0, selected).map(({ id }) => id)}
          onSelectedRowsChange={ignore}
        />
      </Timed>
    </ScrollView>
  );
}

// ---------------------------------------------------------------- calendar

const DAYS = 28;

/**
 * A date picker with its calendar open, whose chosen day moves 28 times through one month: the
 * time to draw the month again when one day stops being the chosen one and another becomes it.
 */
function CalendarCase({ onResult }: CaseProps) {
  "use no memo";
  const commits = useRef<number[]>([]);
  const step = useSteps(DAYS - 1, 100, () => {
    const [mount = 0, ...changes] = commits.current;
    onResult({ mountMs: round(mount), change: summary(changes) });
  });
  const day = `2026-03-${String(step + 1).padStart(2, "0")}` as IsoDate;
  const styles = useStyles();
  return (
    <View style={styles.page}>
      <Timed onCommit={(ms) => commits.current.push(ms)}>
        <DatePicker label="Due" value={day} onChange={ignore} defaultOpen />
      </Timed>
    </View>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    screen: { flex: 1 },
    report: { padding: space[4], fontSize: 13 },
    page: { padding: space[4], gap: space[3] },
    row: { gap: space[2] },
    actions: { flexDirection: "row", alignItems: "center", gap: space[2] },
  }),
);
