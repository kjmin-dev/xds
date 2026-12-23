//! Inline human-in-the-loop confirmation card for approving, rejecting, or editing a proposed
//! agent action with risk level and status.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, accesskit, div, px,
};

use crate::Badge;
use crate::BadgeTone;
use crate::ButtonVariant;
use crate::ControlSize;
use crate::Direction;
use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::a11y::readable;
use crate::button;
use crate::color;
use crate::controls::IconSize;
use crate::controls::icon;
use crate::defaults;
use crate::direction;
use crate::labels;
use crate::palette;
use crate::theme::mono_family;
use crate::theme::theme;

/// Risk level tone of an [`AgentApproval`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum AgentApprovalTone {
    #[default]
    Low,
    Medium,
    High,
}

/// Decision status of an [`AgentApproval`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum AgentApprovalStatus {
    #[default]
    Pending,
    Approved,
    Rejected,
    Edited,
}

type ActionHandler = Rc<dyn Fn(&mut Window, &mut App)>;

/// Inline human-in-the-loop confirmation card for approving, rejecting, or editing a proposed
/// agent action.
#[derive(IntoElement)]
pub struct AgentApproval {
    id: ElementId,
    title: SharedString,
    description: Option<SharedString>,
    tone: Option<AgentApprovalTone>,
    status: AgentApprovalStatus,
    details: Option<SharedString>,
    approve_label: Option<SharedString>,
    reject_label: Option<SharedString>,
    edit_label: Option<SharedString>,
    on_approve: Option<ActionHandler>,
    on_reject: Option<ActionHandler>,
    on_edit: Option<ActionHandler>,
    style: StyleRefinement,
}

impl AgentApproval {
    pub fn new(id: impl Into<ElementId>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: None,
            tone: None,
            status: AgentApprovalStatus::Pending,
            details: None,
            approve_label: None,
            reject_label: None,
            edit_label: None,
            on_approve: None,
            on_reject: None,
            on_edit: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn tone(mut self, tone: AgentApprovalTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn status(mut self, status: AgentApprovalStatus) -> Self {
        self.status = status;
        self
    }

    pub fn details(mut self, details: impl Into<SharedString>) -> Self {
        self.details = Some(details.into());
        self
    }

    pub fn approve_label(mut self, label: impl Into<SharedString>) -> Self {
        self.approve_label = Some(label.into());
        self
    }

    pub fn reject_label(mut self, label: impl Into<SharedString>) -> Self {
        self.reject_label = Some(label.into());
        self
    }

    pub fn edit_label(mut self, label: impl Into<SharedString>) -> Self {
        self.edit_label = Some(label.into());
        self
    }

    pub fn on_approve(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_approve = Some(Rc::new(handler));
        self
    }

    pub fn on_reject(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_reject = Some(Rc::new(handler));
        self
    }

    pub fn on_edit(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_edit = Some(Rc::new(handler));
        self
    }
}

impl Styled for AgentApproval {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for AgentApproval {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let mono = mono_family(cx);
        let lbl = labels(cx);
        let tone = self
            .tone
            .or_else(|| defaults(cx).agent_approval.tone)
            .unwrap_or_default();

        let (accent_color, risk_icon, risk_label) = match tone {
            AgentApprovalTone::Low => (c.approval_low, tokens::Icon::Shield, lbl.risk_low),
            AgentApprovalTone::Medium => (
                c.approval_medium,
                tokens::Icon::TriangleAlert,
                lbl.risk_medium,
            ),
            AgentApprovalTone::High => (c.approval_high, tokens::Icon::CircleAlert, lbl.risk_high),
        };

        let status_badge = match self.status {
            AgentApprovalStatus::Pending => None,
            AgentApprovalStatus::Approved => Some((BadgeTone::Success, lbl.approved)),
            AgentApprovalStatus::Rejected => Some((BadgeTone::Danger, lbl.rejected)),
            AgentApprovalStatus::Edited => Some((BadgeTone::Accent, lbl.edited)),
        };

        let approve_label = self.approve_label.unwrap_or(lbl.approve);
        let reject_label = self.reject_label.unwrap_or(lbl.reject);
        let edit_label = self.edit_label.unwrap_or(lbl.edit);

        let header = div()
            .flex()
            .flex_row_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(
                        icon(risk_icon)
                            .icon_size(IconSize::Sm)
                            .text_color(color(accent_color)),
                    )
                    .child(
                        div()
                            .typography(t.typography.body_strong)
                            .text_color(color(c.text_primary))
                            .child(self.title.clone()),
                    ),
            )
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(readable(
                        (self.id.clone(), "risk"),
                        risk_label,
                        div()
                            .typography(t.typography.footnote)
                            .text_color(color(accent_color)),
                    ))
                    .when_some(status_badge, |el, (badge_tone, text)| {
                        el.child(
                            // Said when the decision is taken. What macOS says of a live
                            // region is its value.
                            a11y_flags(
                                div()
                                    .id((self.id.clone(), "status"))
                                    .role(Role::Status)
                                    .child(Badge::new(text.clone()).tone(badge_tone)),
                                NodeFlags {
                                    live: Some(accesskit::Live::Polite),
                                    label: Some(text.clone()),
                                    value: Some(text),
                                    ..NodeFlags::default()
                                },
                            ),
                        )
                    }),
            );

        let mut root = div()
            .id(self.id.clone())
            .role(Role::Region)
            .aria_label(self.title)
            .flex()
            .flex_col()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .map(|card| match dir {
                Direction::Ltr => card.border_l(px(t.space.s1)),
                Direction::Rtl => card.border_r(px(t.space.s1)),
            })
            .bg(color(c.background_surface))
            .child(header)
            .when_some(self.description, |el, description| {
                el.child(readable(
                    (self.id.clone(), "description"),
                    description,
                    div()
                        .typography(t.typography.body)
                        .text_color(color(c.text_secondary)),
                ))
            })
            .when_some(self.details, |el, details| {
                el.child(readable(
                    (self.id.clone(), "details"),
                    details,
                    div()
                        .p(px(t.space.s3))
                        .rounded(px(t.radius.sm))
                        .border(px(t.border.width_thin))
                        .border_color(color(c.border_default))
                        .bg(color(c.kbd_background))
                        .typography(t.typography.detail)
                        .font_family(mono)
                        .text_color(color(c.text_primary)),
                ))
            });

        if self.status == AgentApprovalStatus::Pending {
            let approve_variant = if tone == AgentApprovalTone::High {
                ButtonVariant::Danger
            } else {
                ButtonVariant::Primary
            };
            let on_approve = self.on_approve;
            let on_reject = self.on_reject;
            let on_edit = self.on_edit;

            let mut approve_btn = button((self.id.clone(), "approve"), approve_label)
                .variant(approve_variant)
                .control_size(ControlSize::Sm);
            if let Some(cb) = on_approve {
                approve_btn = approve_btn.on_click(move |_, window, cx| cb(window, cx));
            }

            let mut reject_btn = button((self.id.clone(), "reject"), reject_label)
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm);
            if let Some(cb) = on_reject {
                reject_btn = reject_btn.on_click(move |_, window, cx| cb(window, cx));
            }

            let actions = div()
                .flex()
                .flex_row_in(dir)
                .items_center()
                .gap(px(t.space.s2))
                .child(approve_btn)
                .child(reject_btn)
                .when_some(on_edit, |el, cb| {
                    el.child(
                        button((self.id.clone(), "edit"), edit_label)
                            .variant(ButtonVariant::Ghost)
                            .control_size(ControlSize::Sm)
                            .on_click(move |_, window, cx| cb(window, cx)),
                    )
                });
            root = root.child(actions);
        }

        root.style().refine(&self.style);
        root
    }
}
