use super::DesignPreview;
use super::Look;
use super::section;
use crate::CheckboxGroup;
use crate::CheckboxOption;
use gpui_kit::Context;
use gpui_kit::Div;
use gpui_kit::ParentElement as _;
use gpui_kit::SharedString;
#[derive(Default)]
pub(super) struct State {
    values: Vec<SharedString>,
}
fn options() -> Vec<CheckboxOption> {
    vec![
        CheckboxOption::new("email", "Email").description("Weekly summary"),
        CheckboxOption::new("sms", "SMS"),
        CheckboxOption::new("push", "Push").disabled(true),
    ]
}
pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    section("CheckboxGroup", look.t)
        .child(
            CheckboxGroup::new("group-updates", "Updates", options())
                .values(preview.checkbox_group.values.clone())
                .description("Choose your channels.")
                .on_values_change(cx.listener(|this, values: &Vec<SharedString>, _, cx| {
                    this.checkbox_group.values.clone_from(values);
                    cx.notify();
                })),
        )
        .child(
            CheckboxGroup::new("group-error", "Required choices", options())
                .error(Some("Choose at least one channel.")),
        )
        .child(
            CheckboxGroup::new("group-disabled", "Managed choices", options())
                .values(["email"])
                .disabled(true),
        )
}
