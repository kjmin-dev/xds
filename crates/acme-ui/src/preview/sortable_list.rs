use gpui_kit::{Context, IntoElement, SharedString};

use crate::SortableList;
use crate::SortableListItem;

use super::DesignPreview;

pub(super) struct State {
    order: Vec<SharedString>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            order: ["tokens", "checks", "approval", "publish", "announce"]
                .map(Into::into)
                .into(),
        }
    }
}

pub(super) fn render(
    preview: &DesignPreview,
    cx: &mut Context<DesignPreview>,
) -> impl IntoElement + use<> {
    let items = preview.sortable_list.order.iter().map(|id| {
        let item = |label: &'static str| SortableListItem::new(id.clone(), label);
        match id.as_ref() {
            "tokens" => item("Build design tokens").description("Generates platform token files"),
            "checks" => item("Run contract tests").description("Validates component APIs"),
            "approval" => item("Wait for approval")
                .description("Stays third")
                .disabled(true),
            "publish" => item("Publish release artifacts"),
            _ => item("Announce the release"),
        }
    });
    SortableList::new("preview-tier4-sortable", "Deployment order", items).on_reorder(cx.listener(
        |this, order: &[SharedString], _, cx| {
            this.sortable_list.order = order.to_vec();
            cx.notify();
        },
    ))
}
