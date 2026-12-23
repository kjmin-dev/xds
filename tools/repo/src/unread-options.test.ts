import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { type Source, unreadOptions } from "./unread-options.ts";

const root = join(import.meta.dirname, "../../..");

/** The components of each client that takes options in its own language. */
const CLIENTS: { dir: string; files: RegExp }[] = [
  { dir: "crates/acme-ui/src", files: /\.rs$/ },
  { dir: "crates/acme-ui-nsh/src/components", files: /\.rs$/ },
  { dir: "flutter/ui/lib/src", files: /(?<!\.g)\.dart$/ },
  { dir: "kotlin/ui/src/commonMain/kotlin/acme/ui", files: /\.kt$/ },
  { dir: "packages/ui-native/src", files: /\.tsx$/ },
  { dir: "swift/ui/Sources/AcmeUI/Components", files: /\.swift$/ },
];

const NO_LEVELS = "the platform's accessibility has headings without levels";
const SHEET = "it opens as a sheet, which has one place: a difference of the contract";
const SCROLLS = "the sheet's months scroll, so it has no buttons to step through them";
const TODO = "https://github.com/kjmin-dev/xds/issues/216";

/** Options that nothing reads, each with why. One that is read again has to leave the list. */
const UNREAD: Record<string, string> = {
  "crates/acme-ui-nsh/src/components/data_nav.rs SplitterPanel.min_size": TODO,
  "crates/acme-ui-nsh/src/components/data_nav.rs TableColumn.numeric": TODO,
  "crates/acme-ui-nsh/src/components/overlays.rs CommandPaletteItem.group": TODO,
  "crates/acme-ui/src/collapsible.rs Collapsible.default_open": TODO,
  "crates/acme-ui/src/command_palette.rs CommandPalette.shortcut": TODO,
  "crates/acme-ui/src/command_palette.rs CommandPaletteItem.group": TODO,
  "crates/acme-ui/src/copy_button.rs CopyButton.copied_duration": TODO,
  "crates/acme-ui/src/copy_button.rs CopyButton.copied_label": TODO,
  "crates/acme-ui/src/date_time_picker.rs DateTimePicker.disabled": TODO,
  "crates/acme-ui/src/date_time_picker.rs DateTimePicker.max": TODO,
  "crates/acme-ui/src/date_time_picker.rs DateTimePicker.min": TODO,
  "crates/acme-ui/src/date_time_picker.rs DateTimePicker.on_value_change": TODO,
  "crates/acme-ui/src/date_time_picker.rs DateTimePicker.step": TODO,
  "crates/acme-ui/src/file_upload.rs UploadFile.uri": "kept for the app, which reads it",
  "crates/acme-ui/src/table.rs Table.on_page_change": TODO,
  "crates/acme-ui/src/table.rs Table.on_selected_rows_change": TODO,
  "crates/acme-ui/src/table.rs Table.page": TODO,
  "crates/acme-ui/src/table.rs Table.page_size": TODO,
  "crates/acme-ui/src/table.rs Table.resizable_columns": TODO,
  "crates/acme-ui/src/table.rs Table.resize_column_label": TODO,
  "crates/acme-ui/src/table.rs Table.select_all_label": TODO,
  "crates/acme-ui/src/table.rs Table.select_row_label": TODO,
  "crates/acme-ui/src/table.rs Table.selectable": TODO,
  "crates/acme-ui/src/table.rs Table.selected_rows": TODO,
  "crates/acme-ui/src/table.rs Table.total_rows": TODO,
  "crates/acme-ui/src/tag_input.rs TagInput.allow_duplicates": TODO,
  "crates/acme-ui/src/tag_input.rs TagInput.max_tags": TODO,
  "crates/acme-ui/src/tag_input.rs TagInput.remove_label": TODO,
  "crates/acme-ui/src/tag_input.rs TagInput.suggestions": TODO,
  "flutter/ui/lib/src/date_time_picker.dart DateTimePicker.use24Hour": TODO,
  "flutter/ui/lib/src/tag_input.dart TagInput.suggestions": TODO,
  "kotlin/ui/src/commonMain/kotlin/acme/ui/DateTimePicker.kt DateTimePicker.use24Hour": TODO,
  "kotlin/ui/src/commonMain/kotlin/acme/ui/SectionHeader.kt SectionHeader.level": NO_LEVELS,
  "kotlin/ui/src/commonMain/kotlin/acme/ui/TagInput.kt TagInput.suggestions": TODO,
  "packages/ui-native/src/DateRangePicker.tsx DateRangePicker.nextLabel": SCROLLS,
  "packages/ui-native/src/DateRangePicker.tsx DateRangePicker.previousLabel": SCROLLS,
  "packages/ui-native/src/Menu.tsx Menu.align": SHEET,
  "packages/ui-native/src/Popover.tsx Popover.placement": SHEET,
  "packages/ui-native/src/SectionHeader.tsx SectionHeader.level": NO_LEVELS,
  "swift/ui/Sources/AcmeUI/Components/DateRangePicker.swift AcmeDateRangePicker.nextLabel": SCROLLS,
  "swift/ui/Sources/AcmeUI/Components/DateRangePicker.swift AcmeDateRangePicker.previousLabel":
    SCROLLS,
  "swift/ui/Sources/AcmeUI/Components/DateTimePicker.swift AcmeDateTimePicker.use24Hour": TODO,
  "swift/ui/Sources/AcmeUI/Components/Menu.swift AcmeMenu.align": SHEET,
  "swift/ui/Sources/AcmeUI/Components/Popover.swift AcmePopover.placement": SHEET,
  "swift/ui/Sources/AcmeUI/Components/TagInput.swift AcmeTagInput.suggestions": TODO,
};

async function sourcesOf({ dir, files }: { dir: string; files: RegExp }): Promise<Source[]> {
  const paths = await readdir(join(root, dir), { recursive: true });
  return Promise.all(
    paths
      .filter((path) => files.test(path) && !path.startsWith("preview"))
      .map(async (path) => ({
        path: join(dir, path),
        text: await readFile(join(root, dir, path), "utf8"),
      })),
  );
}

test("a component reads every option it takes", async () => {
  const clients = await Promise.all(CLIENTS.map(sourcesOf));
  assert.deepEqual(clients.flatMap(unreadOptions).toSorted(), Object.keys(UNREAD).toSorted());
});

const unread = (path: string, text: string, others: Source[] = []) =>
  unreadOptions([{ path, text }, ...others]).filter((option) => option.startsWith(`${path} `));

test("a Rust builder that stores an option and never reads it is found", () => {
  const source = (body: string) => `
pub struct Feed {
    /// Called "often": self.on_change
    on_change: Option<Handler>,
    pub sticky: bool,
}
impl Feed {
    pub const fn sticky(mut self, sticky: bool) -> Self {
        self.sticky = sticky;
        self
    }
    pub fn on_change(mut self, handler: Handler) -> Self {
        self.on_change = Some(handler);
        self
    }
    fn render(self) { ${body} }
}`;
  const both = ["feed.rs Feed.on_change", "feed.rs Feed.sticky"];
  assert.deepEqual(unread("feed.rs", source("")), both);
  assert.deepEqual(unread("feed.rs", source('call("image/*", self.sticky)')), [both[0]]);
  assert.deepEqual(unread("feed.rs", source("let Self { on_change, sticky } = self;")), []);
  // A module under it reads its fields, and another file those it shows.
  const under = { path: "feed/rows.rs", text: "f(feed.on_change)" };
  const beside = { path: "list.rs", text: "f(feed.sticky, feed.on_change)" };
  assert.deepEqual(unread("feed.rs", source(""), [under]), [both[1]]);
  assert.deepEqual(unread("feed.rs", source(""), [beside]), [both[0]]);
});

test("an option of a Rust component is told from one its item has under the same name", () => {
  const source = (body: string) => `
struct Item { sticky: bool }
impl Item { fn sticky(mut self, sticky: bool) -> Self { self.sticky = sticky; self } }
struct Feed { sticky: bool, items: Vec<Item> }
impl Feed { fn sticky(mut self, sticky: bool) -> Self { self.sticky = sticky; self } }
impl RenderOnce for Feed { fn render(self) { for item in self.items { f(item.sticky) } ${body} } }`;
  assert.deepEqual(unread("feed.rs", source("")), ["feed.rs Feed.sticky"]);
  assert.deepEqual(unread("feed.rs", source("f(self\n    .sticky)")), []);
});

test("a widget's field that only its constructor names is found", () => {
  const source = (body: string) => `
class Feed extends StatelessWidget {
  const Feed({super.key, this.sticky = false, required this.id});
  final bool sticky;
  final String id;
  Widget build(BuildContext context) => ${body};
}`;
  assert.deepEqual(unread("feed.dart", source("Row(sticky: true)")), [
    "feed.dart Feed.sticky",
    "feed.dart Feed.id",
  ]);
  const other = { path: "list.dart", text: "feed.id" };
  assert.deepEqual(unread("feed.dart", source("Text('$sticky')"), [other]), []);
});

test("a SwiftUI view's private property that only its initializer names is found", () => {
  const source = (body: string) => `
public struct AcmeFeed: View {
    private let sticky: Bool
    public init(sticky: Bool = false) {
        self.sticky = sticky
    }
    public var body: some View { ${body} }
}`;
  assert.deepEqual(unread("Feed.swift", source('Text("")')), ["Feed.swift AcmeFeed.sticky"]);
  assert.deepEqual(unread("Feed.swift", source('Text("\\(sticky)")')), []);
});

test("a parameter of a public composable that its body never names is found", () => {
  const source = (body: string) => `
@Composable
fun Feed(
    sticky: Boolean = false,
    onChange: (Int) -> Unit = {},
) {
    ${body}
}
@Composable
private fun Row(sticky: Boolean) { Text("$sticky") }`;
  assert.deepEqual(unread("Feed.kt", source("onChange(1)")), ["Feed.kt Feed.sticky"]);
  assert.deepEqual(unread("Feed.kt", source("Row(sticky = sticky); onChange(1)")), []);
});

test("a prop that a React Native component leaves out of what it takes is found", () => {
  const source = (taken: string) => `
export type FeedProps = {
  /** Keeps the header. */
  sticky?: boolean;
  id: string;
};
export function Feed({ ${taken} }: FeedProps) { return id; }`;
  assert.deepEqual(unread("Feed.tsx", source("id")), ["Feed.tsx Feed.sticky"]);
  assert.deepEqual(unread("Feed.tsx", source("id, sticky")), []);
  assert.deepEqual(unread("Feed.tsx", source("id, ...rest")), []);
});
