//! Navigation & Data preview section: Tabs, Breadcrumb, Pagination, Steps, Table, and for a
//! pointer Sidebar, Splitter and `TreeView`.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::{for_pointer, section_card};
use crate::components::data_nav::{
    Breadcrumb, BreadcrumbItem, Pagination, Sidebar, SidebarItem, SidebarSection, Splitter,
    SplitterPanel, StepItem, Steps, TabItem, Table, TableColumn, TableRow, Tabs, TreeNode,
    TreeView,
};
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
        .child(steps);
    // The parts of a desktop's window, which the contract keeps for the pointer clients.
    if pointer {
        body = body.child(sidebar).child(splitter);
    }
    body = body.child(table);
    if pointer {
        body = body.child(tree);
    }
    section_card(
        "Navigation & Data",
        if pointer {
            "Tabs, Breadcrumb, Pagination, Steps, Sidebar, Splitter, virtualized Table, and TreeView."
        } else {
            "Tabs, Breadcrumb, Pagination, Steps, and virtualized Table."
        },
        body,
    )
}
