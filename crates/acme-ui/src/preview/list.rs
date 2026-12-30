//! List: tables, list rows in a card, and compact rows to select.

use acme_tokens as tokens;
use gpui_kit::{Context, Div, ParentElement as _, SharedString, Styled as _, div, px};

use crate::Avatar;
use crate::Badge;
use crate::BadgeTone;
use crate::ControlSize;
use crate::CountBadge;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::ListRow;
use crate::SortDirection;
use crate::Table;
use crate::TableColumn;
use crate::TableRow;
use crate::TableSort;
use crate::TextVariant;
use crate::button;
use crate::card;
use crate::color;
use crate::divider;
use crate::icon;
use crate::switch;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::section;

/// Whom the members table shows, four at a time.
const MEMBERS: [[&str; 3]; 9] = [
    ["Ada Lovelace", "Owner", "London"],
    ["Alan Turing", "Editor", "Manchester"],
    ["Barbara Liskov", "Editor", "Boston"],
    ["Edsger Dijkstra", "Viewer", "Rotterdam"],
    ["Grace Hopper", "Editor", "Arlington"],
    ["Katherine Johnson", "Viewer", "Hampton"],
    ["Margaret Hamilton", "Owner", "Cambridge"],
    ["Radia Perlman", "Viewer", "Seattle"],
    ["Tim Berners-Lee", "Viewer", "Geneva"],
];

/// What the files table shows, and the values its rows are sorted by: the size in bytes and the
/// day as YYYY-MM-DD, beside the text of their cells. The same as the web preview's.
const FILES: [(&str, &str, &str, u64, &str, &str, &str); 4] = [
    (
        "brief",
        "Project brief.pdf",
        "Ada Lovelace",
        2_400_000,
        "2.4 MB",
        "2026-03-10",
        "Mar 10, 2026",
    ),
    (
        "budget",
        "Budget 2026.xlsx",
        "Grace Hopper",
        860_000,
        "860 KB",
        "2026-03-12",
        "Mar 12, 2026",
    ),
    (
        "logo",
        "Logo.svg",
        "Ada Lovelace",
        48_000,
        "48 KB",
        "2026-02-27",
        "Feb 27, 2026",
    ),
    (
        "notes",
        "Meeting notes.md",
        "Alan Turing",
        12_000,
        "12 KB",
        "2026-03-14",
        "Mar 14, 2026",
    ),
];

/// The files table's columns, sortable as the web preview's or not at all.
fn file_columns(sortable: bool) -> Vec<TableColumn> {
    let column = |key: &'static str, label: &'static str, can_sort: bool| {
        let column = TableColumn::new(key, label);
        if sortable && can_sort {
            column.sortable()
        } else {
            column
        }
    };
    vec![
        column("name", "Name", true),
        column("owner", "Owner", false),
        column("size", "Size", true).align_end(),
        column("modified", "Modified", true),
    ]
}

/// The files in the order the sort asks for, which the app keeps: the table does not sort.
fn file_rows(sort: &TableSort) -> Vec<TableRow> {
    let mut files = FILES.to_vec();
    match sort.column.as_ref() {
        "size" => files.sort_by_key(|file| file.3),
        "modified" => files.sort_by_key(|file| file.5),
        _ => files.sort_by_key(|file| file.1),
    }
    if sort.direction == SortDirection::Descending {
        files.reverse();
    }
    files
        .into_iter()
        .map(|(id, name, owner, _, size, _, modified)| {
            TableRow::new(id, [name, owner, size, modified])
        })
        .collect()
}

const FOLDERS: [(&str, tokens::Icon); 3] = [
    ("Inbox", tokens::Icon::Mail),
    ("Starred", tokens::Icon::Star),
    ("Scheduled", tokens::Icon::Clock),
];

/// How the files are sorted, and the folder selected.
pub(super) struct State {
    file_sort: TableSort,
    folder: usize,
    members: Vec<SharedString>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            file_sort: TableSort::new("modified", SortDirection::Descending),
            folder: 0,
            members: vec!["member-2".into()],
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.list;
    let folders = FOLDERS
        .into_iter()
        .enumerate()
        .map(|(index, (name, glyph))| {
            let folder = ListRow::new(("folder", index), name)
                .compact()
                .selected(state.folder == index)
                .leading(icon(glyph).icon_size(IconSize::Sm))
                .on_click(cx.listener(move |this, _, _, cx| {
                    this.list.folder = index;
                    cx.notify();
                }));
            if index == 0 {
                folder.trailing(CountBadge::new("folder-unread", 3).label("3 unread messages"))
            } else {
                folder
            }
        })
        .collect::<Vec<_>>();

    section("List", t)
        .child(
            Table::new("files", "Files", file_columns(true))
                .rows(file_rows(&state.file_sort))
                .sort(state.file_sort.clone())
                .on_sort_change(cx.listener(|this, sort: &TableSort, _, cx| {
                    this.list.file_sort = sort.clone();
                    cx.notify();
                })),
        )
        .child(
            Table::new("shared-files", "Shared files", file_columns(false))
                .empty("Nothing has been shared with you yet."),
        )
        .child(
            Table::new(
                "releases",
                "Releases",
                [
                    TableColumn::new("version", "Version"),
                    TableColumn::new("date", "Date"),
                    TableColumn::new("state", "State"),
                    TableColumn::new("downloads", "Downloads").align_end(),
                ],
            )
            .rows((1..=30).map(|number| {
                TableRow::new(
                    format!("release-{number}"),
                    [
                        format!("1.{}.0", 30 - number),
                        format!("Week {number}"),
                        "Stable".to_owned(),
                        format!("{}", number * 120),
                    ],
                )
            }))
            .sticky_header(true)
            .sticky_first_column(true)
            .h(px(t.space.s16 * 4.0)),
        )
        .child(
            Table::new(
                "members",
                "Members",
                [
                    TableColumn::new("name", "Name"),
                    TableColumn::new("role", "Role"),
                    TableColumn::new("city", "City"),
                ],
            )
            .rows(MEMBERS.iter().enumerate().map(|(index, cells)| {
                TableRow::new(format!("member-{}", index + 1), cells.iter().copied())
            }))
            .selectable(true)
            .selected_rows(state.members.clone())
            .on_selected_rows_change(cx.listener(|this, rows: &[SharedString], _, cx| {
                this.list.members = rows.to_vec();
                cx.notify();
            }))
            .page_size(4)
            .resizable_columns(true),
        )
        .child(
            // Rows to press, whose state and action the app draws.
            Table::new(
                "services",
                "Services",
                [
                    TableColumn::new("name", "Service"),
                    TableColumn::new("state", "State").custom().min_width(120.0),
                    TableColumn::new("action", "Action")
                        .custom()
                        .min_width(120.0),
                ],
            )
            .rows(
                [
                    ["Gateway", "Running", ""],
                    ["Mail", "Stopped", ""],
                    ["Search", "Failing", ""],
                ]
                .map(|cells| TableRow::new(cells[0], cells)),
            )
            .reorderable_columns(true)
            .on_row_press(|_, _, _| {})
            .render_cell(|cell, _, _| {
                if cell.column == "state" {
                    let tone = match cell.value.as_ref() {
                        "Running" => BadgeTone::Success,
                        "Failing" => BadgeTone::Danger,
                        _ => BadgeTone::Neutral,
                    };
                    div().child(Badge::new(cell.value.clone()).tone(tone).dot())
                } else {
                    let id = SharedString::from(format!("restart-{}", cell.row_id));
                    div().child(button(id, "Restart").control_size(ControlSize::Sm))
                }
            }),
        )
        .child(
            // Rows bring their own padding, and the dividers run edge to edge.
            card(cx)
                .p(px(0.0))
                .gap(px(0.0))
                .overflow_hidden()
                .child(
                    ListRow::new("row-person", "Ada Lovelace")
                        .description("ada@example.com")
                        .leading(Avatar::new("Ada Lovelace"))
                        .trailing(Badge::new("Owner").tone(BadgeTone::Accent)),
                )
                .child(divider(cx))
                .child(
                    ListRow::new("row-account", "Account")
                        .description("The selected row")
                        .selected(true)
                        .chevron()
                        .on_click(|_, _, _| {}),
                )
                .child(divider(cx))
                .child(
                    ListRow::new("row-notifications", "Notifications")
                        .description("Mentions and replies")
                        .trailing(
                            switch("row-switch", preview.selection.notifications)
                                .accessibility_label("Notifications")
                                .on_click(cx.listener(|this, checked: &bool, _, cx| {
                                    this.selection.notifications = *checked;
                                    cx.notify();
                                })),
                        ),
                )
                .child(divider(cx))
                .child(
                    ListRow::new("row-language", "Language")
                        .trailing(
                            text("English")
                                .variant(TextVariant::Body)
                                .text_color(color(secondary)),
                        )
                        .chevron()
                        .on_click(|_, _, _| {}),
                )
                .child(divider(cx))
                .child(
                    ListRow::new("row-storage", "Storage")
                        .description("Unavailable offline")
                        .chevron()
                        .disabled(true)
                        .on_click(|_, _, _| {}),
                ),
        )
        .child(
            // Compact rows, as in a menu or a sidebar. Click one to select it. The
            // room above and below keeps a selected row clear of the round corners.
            div().flex().flex_row_in(dir).child(
                card(cx)
                    .w(px(260.0))
                    .px(px(0.0))
                    .py(px(t.space.s2))
                    .gap(px(0.0))
                    .children(folders),
            ),
        )
}
