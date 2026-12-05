use super::{Look, section};
use crate::{Splitter, SplitterPanel, text};
use gpui_kit::{Div, ParentElement as _, Styled as _, px};

pub(super) fn render(look: Look) -> Div {
    let mut files = SplitterPanel::new("files", text("Project files"));
    files.min_size = 20.0;
    let mut editor = SplitterPanel::new("editor", text("File contents"));
    editor.min_size = 25.0;
    section("Splitter", look.t).child(
        Splitter::new("workspace", "Workspace", vec![files, editor]).h(px(look.t.space.s12 * 3.0)),
    )
}
