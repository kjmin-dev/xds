use super::DesignPreview;
use super::Look;
use super::section;
use crate::NumberField;
use gpui_kit::Context;
use gpui_kit::Div;
use gpui_kit::ParentElement as _;
pub(super) struct State {
    value: Option<f64>,
}
impl Default for State {
    fn default() -> Self {
        Self { value: Some(2.0) }
    }
}
pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    section("NumberField", look.t)
        .child(
            NumberField::new("quantity", "Quantity")
                .value(preview.number_field.value)
                .min(0.0)
                .max(10.0)
                .step(0.5)
                .description("Up to ten, in half steps.")
                .on_change(cx.listener(|this, value: &Option<f64>, _, cx| {
                    this.number_field.value = *value;
                    cx.notify();
                })),
        )
        .child(
            NumberField::new("adjustment", "Adjustment")
                .value(Some(-1.5))
                .locale("de-DE")
                .error(Some("Review this adjustment.")),
        )
        .child(
            NumberField::new("quantity-disabled", "Locked quantity")
                .value(Some(3.0))
                .disabled(true),
        )
}
