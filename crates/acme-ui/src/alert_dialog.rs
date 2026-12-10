//! Modal confirmation dialog blocking accidental scrim dismissal.

use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};
use crate::{ButtonVariant, ControlSize, button};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum AlertDialogTone {
    #[default]
    Default,
    Danger,
}

type ActionHandler = Rc<dyn Fn(&mut Window, &mut App)>;
type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct AlertDialog {
    id: ElementId,
    open: bool,
    title: SharedString,
    description: Option<SharedString>,
    tone: Option<AlertDialogTone>,
    confirm_label: Option<SharedString>,
    cancel_label: Option<SharedString>,
    loading: bool,
    on_confirm: Option<ActionHandler>,
    on_cancel: Option<ActionHandler>,
    on_open_change: Option<OpenChangeHandler>,
    style: StyleRefinement,
}

impl AlertDialog {
    pub fn new(id: impl Into<ElementId>, open: bool, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            open,
            title: title.into(),
            description: None,
            tone: None,
            confirm_label: None,
            cancel_label: None,
            loading: false,
            on_confirm: None,
            on_cancel: None,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = title.into();
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn tone(mut self, tone: AlertDialogTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub fn confirm_label(mut self, label: impl Into<SharedString>) -> Self {
        self.confirm_label = Some(label.into());
        self
    }

    pub fn cancel_label(mut self, label: impl Into<SharedString>) -> Self {
        self.cancel_label = Some(label.into());
        self
    }

    pub const fn loading(mut self, loading: bool) -> Self {
        self.loading = loading;
        self
    }

    pub fn on_confirm(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_confirm = Some(Rc::new(handler));
        self
    }

    pub fn on_cancel(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_cancel = Some(Rc::new(handler));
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

impl Styled for AlertDialog {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for AlertDialog {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        if !self.open {
            return div().id(self.id);
        }
        let t = theme(cx);
        let c = palette(cx);
        let l = labels(cx);
        let tone = self
            .tone
            .or_else(|| defaults(cx).alert_dialog.tone)
            .unwrap_or_default();
        let confirm_text = self.confirm_label.unwrap_or(l.confirm);
        let cancel_text = self.cancel_label.unwrap_or(l.cancel);
        let loading = self.loading;

        let on_cancel = self.on_cancel.clone();
        let on_open_change = self.on_open_change.clone();
        let cancel_btn = button((self.id.clone(), "cancel"), cancel_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Md)
            .disabled(loading)
            .on_click(move |_, window, cx| {
                if let Some(cb) = &on_cancel {
                    cb(window, cx);
                }
                if let Some(cb) = &on_open_change {
                    cb(false, window, cx);
                }
            });

        let on_confirm = self.on_confirm.clone();
        let confirm_variant = match tone {
            AlertDialogTone::Default => ButtonVariant::Primary,
            AlertDialogTone::Danger => ButtonVariant::Danger,
        };
        let confirm_btn = button((self.id.clone(), "confirm"), confirm_text)
            .variant(confirm_variant)
            .control_size(ControlSize::Md)
            .disabled(loading)
            .on_click(move |_, window, cx| {
                if let Some(cb) = &on_confirm {
                    cb(window, cx);
                }
            });

        let mut surface = div()
            .id(self.id)
            .role(Role::AlertDialog)
            .aria_label(self.title.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s4))
            .p(px(t.space.s5))
            .w(px(420.0))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.dialog_border))
            .bg(color(c.dialog_background))
            .text_color(color(c.text_primary))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .child(div().typography(t.typography.heading).child(self.title))
                    .when_some(self.description, |el, desc| {
                        el.child(
                            div()
                                .typography(t.typography.body)
                                .text_color(color(c.text_secondary))
                                .child(desc),
                        )
                    }),
            )
            .child(
                div()
                    .flex()
                    .justify_end()
                    .gap(px(t.space.s2))
                    .child(cancel_btn)
                    .child(confirm_btn),
            );
        surface.style().refine(&self.style);
        surface
    }
}
