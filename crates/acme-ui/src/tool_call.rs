//! Collapsible execution trace card showing a tool invocation name, status, duration, input
//! payload, and output result.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::Badge;
use crate::BadgeTone;
use crate::DirectionalExt as _;
use crate::SpinnerSize;
use crate::TypographyExt as _;
use crate::color;
use crate::controls::IconSize;
use crate::controls::icon;
use crate::direction;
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

type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// Collapsible execution trace card for a tool invocation.
#[derive(IntoElement)]
pub struct ToolCall {
    id: ElementId,
    name: SharedString,
    status: ToolCallStatus,
    input: Option<SharedString>,
    output: Option<SharedString>,
    duration_ms: Option<u64>,
    open: bool,
    default_open: bool,
    on_open_change: Option<OpenChangeHandler>,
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
            open: false,
            default_open: false,
            on_open_change: None,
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

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.default_open = default_open;
        self.open = default_open;
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for ToolCall {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn format_duration(ms: u64) -> SharedString {
    if ms < 1000 {
        format!("{ms}ms").into()
    } else {
        format!("{:.1}s", (ms as f64) / 1000.0).into()
    }
}

impl RenderOnce for ToolCall {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let mono = mono_family(cx);
        let is_open = self.open;
        let on_open_change = self.on_open_change;

        let (status_badge_tone, status_text) = match self.status {
            ToolCallStatus::Pending => (BadgeTone::Neutral, "Pending"),
            ToolCallStatus::Running => (BadgeTone::Accent, "Running"),
            ToolCallStatus::Success => (BadgeTone::Success, "Success"),
            ToolCallStatus::Error => (BadgeTone::Danger, "Error"),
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

        let trigger = div()
            .id((self.id.clone(), "trigger"))
            .role(Role::Button)
            .aria_label(trigger_label)
            .flex()
            .flex_row_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .min_h(px(t.pointer.control_md))
            .cursor_pointer()
            .on_mouse_down(MouseButton::Left, move |_, window, cx| {
                if let Some(cb) = &on_open_change {
                    cb(!is_open, window, cx);
                }
            })
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(status_icon)
                    .child(
                        div()
                            .typography(t.typography.body_strong)
                            .font_family(mono)
                            .text_color(color(c.text_primary))
                            .child(self.name),
                    )
                    .child(Badge::new(status_text).tone(status_badge_tone)),
            )
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .when_some(self.duration_ms, |el, ms| {
                        el.child(
                            div()
                                .typography(t.typography.footnote)
                                .text_color(color(c.text_secondary))
                                .child(format_duration(ms)),
                        )
                    })
                    .child(
                        icon(if is_open {
                            tokens::Icon::ChevronUp
                        } else {
                            tokens::Icon::ChevronDown
                        })
                        .icon_size(IconSize::Sm)
                        .text_color(color(c.text_secondary)),
                    ),
            );

        let mut root = div()
            .id(self.id)
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .overflow_hidden()
            .child(trigger);

        if is_open && (self.input.is_some() || self.output.is_some()) {
            let details = div()
                .flex()
                .flex_col()
                .gap(px(t.space.s3))
                .p(px(t.space.s3))
                .border_t(px(t.border.width_thin))
                .border_color(color(c.border_default))
                .when_some(self.input, |el, input| {
                    el.child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(t.space.s1))
                            .child(
                                div()
                                    .typography(t.typography.footnote)
                                    .text_color(color(c.text_secondary))
                                    .child("Input"),
                            )
                            .child(
                                div()
                                    .p(px(t.space.s2))
                                    .rounded(px(t.radius.sm))
                                    .bg(color(c.kbd_background))
                                    .typography(t.typography.detail)
                                    .font_family(mono)
                                    .text_color(color(c.text_primary))
                                    .child(input),
                            ),
                    )
                })
                .when_some(self.output, |el, output| {
                    el.child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(t.space.s1))
                            .child(
                                div()
                                    .typography(t.typography.footnote)
                                    .text_color(color(c.text_secondary))
                                    .child("Output"),
                            )
                            .child(
                                div()
                                    .p(px(t.space.s2))
                                    .rounded(px(t.radius.sm))
                                    .bg(color(c.kbd_background))
                                    .typography(t.typography.detail)
                                    .font_family(mono)
                                    .text_color(color(c.text_primary))
                                    .child(output),
                            ),
                    )
                });
            root = root.child(details);
        }

        root.style().refine(&self.style);
        root
    }
}
