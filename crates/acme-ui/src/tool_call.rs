//! Collapsible execution trace card showing a tool invocation name, status, duration, input
//! payload, and output result.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, SharedString, StyleRefinement, Styled, Window, div, px,
};

use crate::Badge;
use crate::BadgeTone;
use crate::SpinnerSize;
use crate::TypographyExt as _;
use crate::a11y::readable;
use crate::color;
use crate::controls::IconSize;
use crate::controls::icon;
use crate::disclosure::Heading;
use crate::disclosure::Opening;
use crate::disclosure::disclosure_row;
use crate::disclosure::format_duration;
use crate::labels;
use crate::palette;
use crate::spinner;
use crate::theme::mono_family;
use crate::theme::theme;

/// Execution state of a [`ToolCall`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ToolCallStatus {
    #[default]
    Pending,
    Running,
    Success,
    Error,
}

/// Collapsible execution trace card for a tool invocation.
#[derive(IntoElement)]
pub struct ToolCall {
    id: ElementId,
    name: SharedString,
    status: ToolCallStatus,
    input: Option<SharedString>,
    output: Option<SharedString>,
    duration_ms: Option<u64>,
    opening: Opening,
    style: StyleRefinement,
}

impl ToolCall {
    pub fn new(
        id: impl Into<ElementId>,
        name: impl Into<SharedString>,
        status: ToolCallStatus,
    ) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
            status,
            input: None,
            output: None,
            duration_ms: None,
            opening: Opening::default(),
            style: StyleRefinement::default(),
        }
    }

    pub fn input(mut self, input: impl Into<SharedString>) -> Self {
        self.input = Some(input.into());
        self
    }

    pub fn output(mut self, output: impl Into<SharedString>) -> Self {
        self.output = Some(output.into());
        self
    }

    pub const fn duration_ms(mut self, duration_ms: u64) -> Self {
        self.duration_ms = Some(duration_ms);
        self
    }

    /// Whether the details are shown, when the app decides. Without it a press opens and closes
    /// them.
    pub const fn open(mut self, open: bool) -> Self {
        self.opening.open = Some(open);
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.opening.default_open = default_open;
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.opening.on_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for ToolCall {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for ToolCall {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let mono = mono_family(cx);
        let lbl = labels(cx);

        let (status_badge_tone, status_text) = match self.status {
            ToolCallStatus::Pending => (BadgeTone::Neutral, lbl.status_pending),
            ToolCallStatus::Running => (BadgeTone::Accent, lbl.status_running),
            ToolCallStatus::Success => (BadgeTone::Success, lbl.status_success),
            ToolCallStatus::Error => (BadgeTone::Danger, lbl.status_error),
        };

        let status_icon = match self.status {
            ToolCallStatus::Pending => div().child(
                icon(tokens::Icon::Clock)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.text_secondary)),
            ),
            ToolCallStatus::Running => div().child(spinner().spinner_size(SpinnerSize::Sm)),
            ToolCallStatus::Success => div().child(
                icon(tokens::Icon::CircleCheck)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.status_success)),
            ),
            ToolCallStatus::Error => div().child(
                icon(tokens::Icon::CircleX)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.status_danger)),
            ),
        };

        let trigger_label: SharedString = format!("{} ({status_text})", self.name).into();

        let heading = [
            status_icon.into_any_element(),
            div()
                .typography(t.typography.body_strong)
                .font_family(mono)
                .text_color(color(c.text_primary))
                .child(self.name)
                .into_any_element(),
            Badge::new(status_text)
                .tone(status_badge_tone)
                .into_any_element(),
        ];
        let (trigger, is_open) = disclosure_row(
            &self.id,
            Heading {
                name: trigger_label,
                summary: None,
                duration: self.duration_ms.map(format_duration),
                content: heading.into(),
            },
            self.opening,
            window,
            cx,
        );

        let mut root = div()
            .id(self.id.clone())
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .child(trigger);

        if is_open && (self.input.is_some() || self.output.is_some()) {
            let id = self.id;
            let text = |name: SharedString, text: SharedString| {
                div()
                    .flex()
                    .flex_col()
                    .gap(px(t.space.s1))
                    .child(readable(
                        (id.clone(), format!("{name}-name")),
                        name.clone(),
                        div()
                            .typography(t.typography.footnote)
                            .text_color(color(c.text_secondary)),
                    ))
                    .child(readable(
                        (id.clone(), format!("{name}-text")),
                        text,
                        div()
                            .p(px(t.space.s2))
                            .rounded(px(t.radius.sm))
                            .border(px(t.border.width_thin))
                            .border_color(color(c.border_default))
                            .bg(color(c.kbd_background))
                            .typography(t.typography.detail)
                            .font_family(mono)
                            .text_color(color(c.text_primary)),
                    ))
            };
            let details = div()
                .flex()
                .flex_col()
                .gap(px(t.space.s3))
                .p(px(t.space.s3))
                .border_t(px(t.border.width_thin))
                .border_color(color(c.border_default))
                .children(self.input.map(|input| text(lbl.tool_input, input)))
                .children(self.output.map(|output| text(lbl.tool_output, output)));
            root = root.child(details);
        }

        root.style().refine(&self.style);
        root
    }
}
