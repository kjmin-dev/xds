// The app as a user meets it, on a desktop and on a phone: `nsh test` opens it headless, on an
// engine of its own for each test, and presses and types as a user would.

import { type AccessibilityNode, expect, open, test } from "nsh/test";

const DESKTOP = { platform: "macos", width: 1100, height: 760 } as const;
const PHONE = { platform: "ios", width: 390, height: 844 } as const;

/** The controls a screen reader finds under `name`, as it tells their state. */
function controls(
  node: AccessibilityNode | null,
  name: string,
  found: AccessibilityNode[] = [],
): AccessibilityNode[] {
  if (!node) return found;
  if ((node.name === name || node.label === name) && node.role && node.role !== "text") {
    found.push(node);
  }
  for (const child of node.children) controls(child, name, found);
  return found;
}

// The whole preview in view: an overlay opens beside its trigger, so the trigger is on screen,
// as it is once a user has scrolled to it.
const TALL = 10000;

async function preview(options: typeof DESKTOP | typeof PHONE) {
  const app = await open("./App.tsx", { ...options, height: TALL });
  await app.press("Open Design Preview");
  return app;
}

test("a desktop opens on the home screen, a window with no bar of its own", async () => {
  const app = await open("./App.tsx", DESKTOP);
  expect(app.texts()).toContain("Acme (Native Shell)");
  expect(app.texts()).not.toContain("Acme");
  await app.press("Open Design Preview");
  expect(app.texts()).toContain("Pointer · 70 components");
});

test("a phone opens under a top bar, which goes back from the design preview", async () => {
  const app = await open("./App.tsx", PHONE);
  expect(app.texts()).toContain("Acme");
  await app.press("Open Design Preview");
  expect(app.texts()).toContain("Touch · 66 components");
  expect(app.texts()).toContain("Design");
  await app.press("label:Back >> nth=0");
  expect(app.texts()).toContain("Acme (Native Shell)");
});

test("a component hears the app and the app hears it", async () => {
  const app = await preview(DESKTOP);
  // An event's value comes back as the prop, and the component shows it.
  await app.press("Tokens >> nth=0");
  expect(app.texts()).toContain("Tokens panel");
  await app.press("Week");
  await app.press("Typed props");
  expect(app.texts()).toContain("A prop crosses to Rust as a typed value.");
  // A menu's item reports its value.
  await app.press("Menu");
  await app.press("Rename");
  expect(app.texts()).toContain("Chose rename");
});

test("a menu's item with items opens them, and reports the value of the one chosen", async () => {
  const desktop = await preview(DESKTOP);
  await desktop.press("Menu");
  await desktop.press("Share");
  await desktop.press("Send to");
  await desktop.press("Everyone");
  expect(desktop.texts()).toContain("Chose everyone");

  const phone = await preview(PHONE);
  await phone.press("Menu");
  await phone.press("Share");
  // The sheet shows them in place of its own rows.
  expect(phone.texts()).toContain("Copy the link");
  expect(phone.texts()).not.toContain("Duplicate");
  await phone.press("role:dialog >> Back");
  expect(phone.texts()).toContain("Duplicate");
  await phone.press("Share");
  await phone.press("Copy the link");
  expect(phone.texts()).toContain("Chose copy-link");
});

test("a field keeps what is typed while the app hands each key back", async () => {
  const app = await preview(DESKTOP);
  // Three keys are said before the first comes back: none of them makes the field again.
  await app.type("text:Filter components...", "button");
  expect(app.value("text:button")).toBe("button");
  await app.type("text:button", "s");
  expect(app.value("text:buttons")).toBe("buttons");
});

test("what a dialog holds is the app's own JSX, and its actions close it", async () => {
  const app = await preview(DESKTOP);
  await app.press("Open Dialog");
  expect(app.texts()).toContain("Nothing is published until you confirm.");
  await app.press("Got it");
  expect(app.texts()).not.toContain("Nothing is published until you confirm.");
});

test("the theme's switches reach the components and the app's own views", async () => {
  const app = await preview(DESKTOP);
  await app.setColorScheme("light");
  const light = app.spanStyle("text:Acme Design Preview (NSH, TSX)").color;
  await app.press("Light / Dark");
  const dark = app.spanStyle("text:Acme Design Preview (NSH, TSX)").color;
  expect(dark).not.toBe(light);
  // The input: a finger's components on a desktop, with the bars only a touch screen has.
  await app.press("Pointer / Touch");
  expect(app.texts()).toContain("Touch · 66 components");
  expect(app.texts()).toContain("Touch navigation");
  await app.press("LTR / RTL");
  expect(app.texts()).toContain("Acme Design Preview (NSH, TSX)");
  await app.press("Reset Theme");
  expect(app.texts()).toContain("Pointer · 70 components");
});

test("a choice that is cleared goes from the app's state and from the field", async () => {
  for (const device of [DESKTOP, PHONE]) {
    const app = await preview(device);
    const room = () => controls(app.accessibility(), "Meeting room")[0]?.value;
    expect(room()).toBe("Maple");
    await app.press("label:Clear Meeting room");
    expect(room()).toBe("Choose a room");
    expect(controls(app.accessibility(), "Clear Meeting room")).toHaveLength(0);
    await app.press("label:Meeting room");
    expect(app.texts()).toContain("Second floor");
    await app.press("Elm");
    expect(room()).toBe("Elm");
  }
});

test("an option that is typed is made, chosen and leaves the field as it was", async () => {
  const app = await preview(DESKTOP);
  await app.type("label:Offices", "Oslo");
  await app.press('text:Create "Oslo"');
  expect(app.count("label:Remove Oslo")).toBe(1);
  expect(app.count("label:Remove Seoul")).toBe(1);
  // The list is still open, with nothing typed.
  expect(app.count("role:option[Oslo]")).toBe(1);
  expect(app.count("role:option[Berlin]")).toBe(1);
  expect(app.value("label:Offices")).toBe("");
});

test("a slider says where a drag ended once it has", async () => {
  const app = await open("./test/Parts.tsx", { ...DESKTOP, height: TALL });
  await app.dragAndHold("role:adjustable[Volume]", { x: 200, y: 0 });
  expect(app.shows("Volume 40, kept 40")).toBe(false);
  expect(app.texts().some((text) => text.endsWith("kept 40"))).toBe(true);
  await app.drop();
  const [, moved, kept] =
    app
      .texts()
      .join(" ")
      .match(/Volume (\d+), kept (\d+)/) ?? [];
  expect(kept).toBe(moved);
  expect(kept).not.toBe("40");
});

test("a day and its time go together, with one control in the field of the day", async () => {
  for (const device of [DESKTOP, PHONE]) {
    const app = await preview(device);
    const shown = (field: string) => controls(app.accessibility(), field)[0]?.value;
    const [day, time] = [shown("Release slot date"), shown("Release slot time")];
    expect(day).toContain("2026");
    await app.press("label:Clear Release slot date");
    expect(shown("Release slot date")).not.toBe(day);
    expect(shown("Release slot time")).not.toBe(time);
    expect(controls(app.accessibility(), "Clear Release slot date")).toHaveLength(0);
  }
});

test("under a finger a menu and a sheet come up from the bottom edge", async () => {
  const app = await preview(PHONE);
  await app.press("Menu");
  expect(app.texts()).toContain("Actions");
  await app.press("Delete >> nth=0");
  expect(app.texts()).toContain("Chose delete");
  await app.press("Open Sheet");
  expect(app.texts()).toContain("A drag down, a tap outside or Back closes the sheet.");
  await app.press("Done");
  expect(app.texts()).not.toContain("A drag down, a tap outside or Back closes the sheet.");
});

test("a control shows the value the app gives back", async () => {
  const app = await preview(DESKTOP);
  const control = (name: string) => controls(app.accessibility(), name)[0];
  // What draws only what it is given is made again from the value that comes back.
  expect(control("Accept terms")?.checked).toBe("true");
  await app.press("Accept terms");
  expect(control("Accept terms")?.checked).toBe("false");
  await app.press("Accept terms");
  expect(control("Accept terms")?.checked).toBe("true");
  await app.press("Notifications");
  expect(control("Notifications")?.checked).toBe("false");
  await app.press("Fast >> nth=0");
  expect(control("Fast")?.checked).toBe("true");
  expect(control("Balanced")?.checked).toBe("false");
  await app.press("Month");
  expect(control("Month")?.selected).toBe(true);
  await app.press("Italic >> nth=0");
  expect(control("Italic")?.pressed).toBe("true");
  expect(control("Bold")?.pressed).toBe("true");
  await app.press("South Korea");
  await app.press("Japan");
  expect(app.texts()).toContain("Japan");
  expect(app.texts()).not.toContain("South Korea");
  await app.press("label:Next slide");
  expect(app.texts()).toContain("Slide 2: native views from Rust");
  // What the user moves holds its own value while the app hands each one back: a drag goes on.
  expect(control("Volume")?.value).toBe("40");
  await app.drag("label:Volume", { x: 120 });
  expect(Number(control("Volume")?.value)).toBeGreaterThan(40);
});

test("what an overlay holds is made when it opens, in a popup as in a sheet", async () => {
  const app = await preview(DESKTOP);
  expect(app.texts()).not.toContain("Anchored popover content.");
  await app.press("Popover");
  expect(app.texts()).toContain("Details");
  expect(app.texts()).toContain("Anchored popover content.");
  await app.keyboard.press("Escape");
  expect(app.texts()).not.toContain("Anchored popover content.");
  await app.hover("HoverCard");
  await app.waitFor("Hover preview details.");
  await app.press("Advanced options");
  expect(app.texts()).toContain("Fine-grained reactive bindings.");

  const phone = await preview(PHONE);
  for (const _ of [1, 2]) {
    await phone.press("Open Sheet");
    expect(phone.texts()).toContain("A drag down, a tap outside or Back closes the sheet.");
    await phone.press("Done");
    expect(phone.texts()).not.toContain("A drag down, a tap outside or Back closes the sheet.");
  }
  await phone.press("Popover");
  expect(phone.texts()).toContain("Anchored popover content.");
});

test("standalone icons and colored icons mount cleanly in the foundations preview", async () => {
  const app = await preview(DESKTOP);
  // Both default adaptive Icon and explicit color prop Icon mount in Foundations without warnings,
  // and switching to dark mode keeps the preview live.
  await app.setColorScheme("dark");
  expect(app.texts()).toContain("Foundations & Typography");
});

test("a prompt is sent with Return and answered at the end of the feed", async () => {
  const app = await preview(DESKTOP);
  const placeholder = "text:Ask a follow-up or type @ to mention a file...";
  expect(app.shows("Attach")).toBe(false);
  await app.type(placeholder, "Ship it");
  // The composer keeps its text and its focus while the app hands each key back.
  expect(app.value("text:Ship it")).toBe("Ship it");
  await app.keyboard.press("Enter");
  expect(app.shows("text:Ship it")).toBe(true);
  await app.waitFor("text:/in dark\\.$/");
  expect(app.shows("Jump to latest")).toBe(false);
  // The reader leaves the end, and the control takes them back to it. A message leads to the
  // feed around it; the feed's own label would lead to the page.
  await app.scroll("text:Ship it", -200);
  await app.press("Jump to latest");
  expect(app.shows("Jump to latest")).toBe(false);
});

test("an approval shows the decision the app keeps", async () => {
  const app = await preview(PHONE);
  expect(app.shows("High risk")).toBe(true);
  await app.press("Reject");
  expect(app.shows("Rejected")).toBe(true);
  expect(app.shows("Approve")).toBe(false);
});

test("a tour opens over the app and goes as the app says", async () => {
  for (const device of [DESKTOP, PHONE]) {
    const app = await preview(device);
    await app.press("Start Tour");
    expect(app.texts()).toContain("Welcome");
    await app.press("Skip");
    expect(app.texts()).not.toContain("Welcome");
  }
});

test("a cell's edit reaches the app while the next cell is open already", async () => {
  for (const device of [DESKTOP, PHONE]) {
    const app = await open("./test/Parts.tsx", device);
    const cells = "label:Edit cell: Name";
    // What a column says itself wins, and one that says nothing takes what the table says.
    expect(app.count(cells)).toBe(2);
    expect(app.count("label:Edit cell: Id")).toBe(0);
    expect(app.count("label:Filter column: Name")).toBe(1);
    expect(app.count("label:Filter column: Id")).toBe(0);

    await app.press(`${cells} >> nth=0`);
    await app.type("text:Ada", "!");
    // The app gives the table new rows for the first edit, and the second goes on.
    await app.press(`${cells} >> nth=1`);
    expect(app.shows("Ada!")).toBe(true);
    await app.type("text:Grace", "?");
    await app.press("label:Cancel");
    expect(app.texts()).toContain("Grace");
    expect(app.texts()).not.toContain("Grace?");
  }

  const app = await open("./test/Parts.tsx", DESKTOP);
  await app.press("label:Edit cell: Name >> nth=0");
  await app.keyboard.press("x");
  await app.keyboard.press("Enter");
  expect(app.shows("Adax")).toBe(true);
  // The cell has the focus back, although the table was made again.
  await app.keyboard.press("Enter");
  expect(app.value("text:Adax")).toBe("Adax");
});

test("a column that is moved stays there, whether the app keeps the order or the table", async () => {
  for (const device of [DESKTOP, PHONE]) {
    const app = await open("./test/Columns.tsx", device);
    expect(app.texts()).toContain("Given kind");
    // `kind` is first where the app says so.
    await app.drag("label:Given: Kind", { x: 1000, y: 0 });
    expect(app.texts()).toContain("Given name moons kind");
    await app.drag("label:Own: Name", { x: 1000, y: 0 });
    expect(app.texts()).toContain("Own kind moons name");
    await app.drag("label:Own: Moons", { x: -1000, y: 0 });
    expect(app.texts()).toContain("Own moons kind name");
  }

  const app = await open("./test/Columns.tsx", DESKTOP);
  await app.keyboard.press("Tab");
  await app.keyboard.press("ArrowRight");
  expect(app.texts()).toContain("Given name kind moons");
  // The grip has the focus still.
  await app.keyboard.press("End");
  expect(app.texts()).toContain("Given name moons kind");
  expect(app.accessibility("label:Given: Kind")?.value).toBe("3 / 3");
});

test("a message and a prompt show only the actions asked for", async () => {
  const app = await open("./test/Parts.tsx", DESKTOP);
  expect(app.shows("Nobody listens")).toBe(true);
  expect(app.shows("Branched only")).toBe(true);
  // Only "Heard" asked for "copy"; neither it nor "Branched only" asked for regenerate or feedback.
  expect(app.count("label:Copy") + app.count("text:Copy")).toBe(1);
  expect(app.count("label:Regenerate") + app.count("text:Regenerate")).toBe(0);
  expect(app.count("label:Helpful") + app.count("text:Helpful")).toBe(0);
  expect(app.count("label:Not helpful") + app.count("text:Not helpful")).toBe(0);

  // "Plain prompt" did not set `attachable`, so its attach button does not show even with `attachLabel`.
  expect(app.count("text:Attach") + app.count("text:Attach file")).toBe(0);
  expect(app.count("text:Add context")).toBe(1);
  await app.press("text:Add context");
  expect(app.shows("Attached 1")).toBe(true);
});

test("a code and a number are typed straight through while the app hands each key back", async () => {
  const app = await open("./test/Parts.tsx", { ...DESKTOP, height: TALL });
  // Six characters where the app names no `length`, and no letters.
  await app.type("label:Code", "12a34567");
  expect(app.value("label:Code")).toBe("123456");
  expect(app.shows("Code 123456, completed 1")).toBe(true);

  await app.clear("label:Age");
  await app.type("label:Age", "2");
  expect(app.value("label:Age")).toBe("2");
  await app.type("label:Age", "5");
  expect(app.value("label:Age")).toBe("25");
  expect(app.shows("Age 25")).toBe(true);
  await app.type("label:Age", "0");
  await app.keyboard.press("Tab");
  expect(app.value("label:Age")).toBe("99");
  expect(app.shows("Age 99")).toBe(true);
});

test("a file's row says how far it is, and keeps the focus as it goes on", async () => {
  const app = await open("./test/Uploads.tsx", { ...DESKTOP, clock: {} });
  // The steps wait for the test.
  await app.clock?.pause();
  // The picker's button, and then the control of the first row.
  await app.keyboard.press("Tab");
  await app.keyboard.press("Tab");
  const bar = "role:progressbar[notes.txt]";
  expect(app.count(bar)).toBe(0);
  await app.clock?.runFor(1000);
  expect(app.count(bar)).toBe(1);
  await app.clock?.runFor(1000);
  expect(app.count(bar)).toBe(0);
  expect(app.shows("The connection was lost.")).toBe(true);
  await app.clock?.runFor(1000);
  expect(app.shows("The connection was lost.")).toBe(false);
  expect(app.count("label:Success")).toBe(1);
  await app.keyboard.press("Enter");
  expect(app.shows("Left photo.png")).toBe(true);
});
