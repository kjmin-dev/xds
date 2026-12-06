//! `Splitter`: two panes that start unequal, so that the sizes show which pane is which.

use gpui_kit::{Context, Div, ParentElement as _, Styled as _, px};

use crate::Splitter;
use crate::SplitterPanel;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::section;

pub(super) struct State {
    sizes: Vec<f32>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            sizes: vec![35.0, 65.0],
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let mut files = SplitterPanel::new("files", text("Project files"));
    files.min_size = 20.0;
    let mut editor = SplitterPanel::new("editor", text("File contents"));
    editor.min_size = 25.0;
    section("Splitter", look.t).child(
        Splitter::new("workspace", "Workspace", vec![files, editor])
            .sizes(preview.splitter.sizes.clone())
            .on_sizes_change(cx.listener(|this, sizes: &[f32], _, cx| {
                this.splitter.sizes = sizes.to_vec();
                cx.notify();
            }))
            .h(px(look.t.space.s12 * 3.0)),
    )
}
