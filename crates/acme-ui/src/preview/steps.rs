use super::DesignPreview;
use super::Look;
use super::section;
use crate::StepItem;
use crate::Steps;
use crate::StepsLayout;
use gpui_kit::Context;
use gpui_kit::Div;
use gpui_kit::ParentElement as _;
use gpui_kit::SharedString;
pub(super) struct State {
    value: SharedString,
}
impl Default for State {
    fn default() -> Self {
        Self {
            value: "delivery".into(),
        }
    }
}
fn items() -> Vec<StepItem> {
    vec![
        StepItem::new("account", "Account").completed(true),
        StepItem::new("delivery", "Delivery").description("Choose an address"),
        StepItem::new("payment", "Payment").error("Payment required"),
        StepItem::new("review", "Review").disabled(true),
    ]
}
pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    section("Steps", look.t)
        .child(
            Steps::new("checkout", "Checkout", items())
                .value(Some(preview.steps.value.clone()))
                .layout(StepsLayout::Horizontal)
                .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                    this.steps.value = value.clone();
                    cx.notify();
                })),
        )
        .child(
            Steps::new("checkout-vertical", "Vertical checkout", items())
                .value(Some(preview.steps.value.clone()))
                .layout(StepsLayout::Vertical)
                .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                    this.steps.value = value.clone();
                    cx.notify();
                })),
        )
        .child(Steps::new(
            "checkout-complete",
            "Completed flow",
            [StepItem::new("done", "Finished").completed(true)],
        ))
}
