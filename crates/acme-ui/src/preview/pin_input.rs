use super::DesignPreview;
use super::Look;
use super::section;
use crate::PinInput;
use crate::PinInputType;
use gpui_kit::Context;
use gpui_kit::Div;
use gpui_kit::ParentElement as _;
use gpui_kit::SharedString;
#[derive(Default)]
pub(super) struct State {
    value: SharedString,
}
pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    section("PinInput", look.t)
        .child(
            PinInput::new("code", "Verification code")
                .value(preview.pin_input.value.clone())
                .description("Enter the six-digit code.")
                .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                    this.pin_input.value = value.clone();
                    cx.notify();
                })),
        )
        .child(
            PinInput::new("code-masked", "Private code")
                .value("0123")
                .length(4)
                .mask(true),
        )
        .child(
            PinInput::new("code-alpha", "Recovery code")
                .value("A0B1")
                .length(4)
                .input_type(PinInputType::Alphanumeric)
                .error(Some("This code has expired.")),
        )
        .child(
            PinInput::new("code-disabled", "Locked code")
                .value("123456")
                .disabled(true),
        )
}
