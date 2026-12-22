use gpui_kit::{Context, IntoElement, ParentElement as _};

use crate::FormWizard;
use crate::FormWizardStep;
use crate::text;

use super::DesignPreview;

pub(super) struct State {
    step: usize,
    done: bool,
}

impl Default for State {
    fn default() -> Self {
        Self {
            step: 1,
            done: false,
        }
    }
}

pub(super) fn render(
    preview: &DesignPreview,
    cx: &mut Context<DesignPreview>,
) -> impl IntoElement + use<> {
    let state = &preview.form_wizard;
    let step = cx.processor(|this, step: usize, _, cx| {
        this.form_wizard = State { step, done: false };
        cx.notify();
    });
    let complete = cx.processor(|this, (), _, cx| {
        this.form_wizard.done = true;
        cx.notify();
    });
    FormWizard::new(
        "preview-tier4-wizard",
        "Project setup",
        [
            FormWizardStep::new("basics", "Basics").description("Name your workspace."),
            FormWizardStep::new("clients", "Clients").description("Pick target platforms."),
            FormWizardStep::new("review", "Review").optional(true),
        ],
        state.step,
    )
    .summary(if state.done {
        "The project is set up".to_owned()
    } else {
        format!("{} of 3 steps configured", state.step)
    })
    .on_step_change(step)
    .on_complete(move |window, cx| complete((), window, cx))
    .child(text("Select which client frameworks to scaffold."))
}
