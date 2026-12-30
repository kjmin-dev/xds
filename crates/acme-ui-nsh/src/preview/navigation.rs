//! Navigation & Data preview section: Tabs, Breadcrumb, Pagination, Steps, Sidebar, Table, and
//! for a pointer Splitter and `TreeView`.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::{for_pointer, section_card};
use crate::components::buttons::{ControlSize, button};
use crate::components::data_nav::{
    Breadcrumb, BreadcrumbItem, Pagination, Sidebar, SidebarItem, SidebarSection, Splitter,
    SplitterPanel, StepItem, Steps, TabItem, Table, TableColumn, TableRow, Tabs, TreeNode,
    TreeView,
};
use crate::components::feedback::{Badge, BadgeTone};
use crate::components::typography::text as acme_text;
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let tabs = Tabs::new(vec![
        TabItem::new("overview", "Overview", acme_text("Overview panel")),
        TabItem::new("tokens", "Tokens", acme_text("Tokens panel")),
        TabItem::new("perf", "Performance", acme_text("Zero-overhead NSH")),
    ]);

    let breadcrumb = Breadcrumb::new(vec![
        BreadcrumbItem::new("Workspace"),
        BreadcrumbItem::new("Clients"),
        BreadcrumbItem::new("rust-nsh"),
    ]);

    let pagination = Pagination::new(10).value(2);

    let steps = Steps::new(vec![
        StepItem::new("Tokens"),
        StepItem::new("Components"),
        StepItem::new("Verify"),
    ])
    .value(1);

    let sidebar = Sidebar::new(vec![SidebarSection::new(vec![
        SidebarItem::new("home", "Home").icon(tokens::Icon::Bookmark),
        SidebarItem::new("design", "Design").icon(tokens::Icon::Palette),
    ])])
    .value("design");

    let splitter = Splitter::new(vec![
        SplitterPanel::new(acme_text("Left pane")),
        SplitterPanel::new(acme_text("Right pane")),
    ])
    .h(px(100.0));

    let table = Table::new(
        vec![
            TableColumn::new("name", "Component").sortable(true),
            TableColumn::new("kind", "Category"),
        ],
        vec![
            TableRow::new(
                "r1",
                vec![SharedString::from("Button"), SharedString::from("Action")],
            ),
            TableRow::new(
                "r2",
                vec![SharedString::from("Table"), SharedString::from("Data")],
            ),
        ],
    );

    // Wider than a phone, and as wide as a pointer drags its columns: it scrolls sideways under
    // its first column.
    let wide = Table::new(
        ["Client", "Language", "Input", "Registry"].map(|label| {
            TableColumn::new(label.to_lowercase(), label)
                .width(220.0)
                .sortable(true)
        }),
        [
            ["React", "TypeScript", "Pointer", "npm"],
            ["Compose", "Kotlin", "Touch", "Maven Central"],
            ["Flutter", "Dart", "Touch", "pub.dev"],
            ["Native Shell", "Rust", "Pointer and touch", "crates.io"],
        ]
        .map(|cells| TableRow::new(cells[0], cells.map(SharedString::from).to_vec())),
    )
    .label("Clients")
    .selectable(true)
    .sticky_first_column(true)
    .resizable_columns(true);

    // Rows to press, whose state and action the app draws.
    let services = Table::new(
        [
            TableColumn::new("name", "Service"),
            TableColumn::new("state", "State").custom(true),
            TableColumn::new("action", "Action")
                .custom(true)
                .min_width(120.0),
        ],
        [
            ["Gateway", "Running", ""],
            ["Mail", "Stopped", ""],
            ["Search", "Failing", ""],
        ]
        .map(|cells| TableRow::new(cells[0], cells)),
    )
    .label("Services")
    .reorderable_columns(true)
    .on_row_press(|_| {})
    .render_cell(|cell| {
        if cell.column == "state" {
            let tone = match cell.value.as_str() {
                "Running" => BadgeTone::Success,
                "Failing" => BadgeTone::Danger,
                _ => BadgeTone::Neutral,
            };
            Badge::new(cell.value).tone(tone).dot(true).into_element()
        } else {
            button("Restart")
                .control_size(ControlSize::Sm)
                .into_element()
        }
    });

    let tree = TreeView::new(vec![
        TreeNode::new("root", "crates")
            .icon(tokens::Icon::Folder)
            .children(vec![
                TreeNode::new("tokens", "acme-tokens").icon(tokens::Icon::FileText),
                TreeNode::new("nsh", "acme-ui-nsh").icon(tokens::Icon::FileText),
            ]),
    ])
    .expanded(vec![SharedString::from("root")]);

    let pointer = for_pointer();
    let mut body = view()
        .flex_col()
        .gap(px(tok.space.s3))
        .child(tabs)
        .child(breadcrumb)
        .child(pagination)
        .child(steps)
        .child(sidebar);
    // The parts of a desktop's window, which the contract keeps for the pointer clients.
    if pointer {
        body = body.child(splitter);
    }
    body = body.child(table).child(wide).child(services);
    if pointer {
        body = body.child(tree);
    }
    section_card(
        "Navigation & Data",
        if pointer {
            "Tabs, Breadcrumb, Pagination, Steps, Sidebar, Splitter, virtualized Table, and TreeView."
        } else {
            "Tabs, Breadcrumb, Pagination, Steps, Sidebar, and virtualized Table."
        },
        body,
    )
}
