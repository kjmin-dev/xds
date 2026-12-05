//! `TreeView`: a branch that starts open, so that nested rows show without a click.

use acme_tokens::Icon;
use gpui_kit::{Context, Div, ParentElement as _, SharedString};

use crate::TreeNode;
use crate::TreeView;

use super::DesignPreview;
use super::Look;
use super::section;

pub(super) struct State {
    expanded: Vec<SharedString>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            expanded: vec!["design".into()],
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let file = |id: &'static str, label: &'static str| {
        let mut node = TreeNode::new(id, label);
        node.icon = Some(Icon::FileText);
        node
    };
    let mut design = TreeNode::new("design", "Design");
    design.icon = Some(Icon::Folder);
    design.children = vec![file("tokens", "Tokens"), file("themes", "Themes")];
    let mut archive = TreeNode::new("archive", "Archive");
    archive.disabled = true;
    section("TreeView", look.t).child(
        TreeView::new("files", "Project files", vec![design, archive])
            .multiple(true)
            .expanded(preview.tree_view.expanded.clone())
            .on_expanded_change(cx.listener(|this, ids: &[SharedString], _, cx| {
                this.tree_view.expanded = ids.to_vec();
                cx.notify();
            })),
    )
}
