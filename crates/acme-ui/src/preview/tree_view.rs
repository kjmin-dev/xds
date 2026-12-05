use super::{Look, section};
use crate::{TreeNode, TreeView};
use acme_tokens::Icon;
use gpui_kit::{Div, ParentElement as _};

pub(super) fn render(look: Look) -> Div {
    let mut design = TreeNode::new("design", "Design");
    design.icon = Some(Icon::Folder);
    design.children = vec![
        TreeNode::new("tokens", "Tokens"),
        TreeNode::new("themes", "Themes"),
    ];
    let mut archive = TreeNode::new("archive", "Archive");
    archive.disabled = true;
    section("TreeView", look.t)
        .child(TreeView::new("files", "Project files", vec![design, archive]).multiple(true))
}
