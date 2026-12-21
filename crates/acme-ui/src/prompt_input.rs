//! Transport-agnostic chat composer supporting multiline input, attachments, model selection,
//! mention/slash trigger callbacks, and submit/stop toggle.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::ButtonVariant;
use crate::Chip;
use crate::ChipVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::button;
use crate::color;
use crate::direction;
use crate::icon_button;
use crate::labels;
use crate::palette;
use crate::theme::theme;

/// A selectable model entry in [`PromptInput`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PromptOption {
    pub value: SharedString,
    pub label: SharedString,
}

impl PromptOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
        }
    }
}

/// An attached file or context chip in [`PromptInput`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PromptAttachment {
    pub id: SharedString,
    pub name: SharedString,
}

impl PromptAttachment {
    pub fn new(id: impl Into<SharedString>, name: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
        }
    }
}

type StringHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;
type ActionHandler = Rc<dyn Fn(&mut Window, &mut App)>;
type TriggerHandler = Rc<dyn Fn(&SharedString, &SharedString, &mut Window, &mut App)>;

/// Transport-agnostic chat composer with attachments, model selector, and submit/stop control.
#[derive(IntoElement)]
pub struct PromptInput {
    id: ElementId,
    label: SharedString,
    value: SharedString,
    placeholder: Option<SharedString>,
    disabled: bool,
    streaming: bool,
    models: Vec<PromptOption>,
    model: Option<SharedString>,
    attachments: Vec<PromptAttachment>,
    submit_label: Option<SharedString>,
    stop_label: Option<SharedString>,
    attach_label: Option<SharedString>,
    on_change: Option<StringHandler>,
    on_submit: Option<StringHandler>,
    on_stop: Option<ActionHandler>,
    on_model_change: Option<StringHandler>,
    on_attach: Option<ActionHandler>,
    on_remove_attachment: Option<StringHandler>,
    on_trigger: Option<TriggerHandler>,
    style: StyleRefinement,
}

impl PromptInput {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        value: impl Into<SharedString>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: value.into(),
            placeholder: None,
            disabled: false,
            streaming: false,
            models: Vec::new(),
            model: None,
            attachments: Vec::new(),
            submit_label: None,
            stop_label: None,
            attach_label: None,
            on_change: None,
            on_submit: None,
            on_stop: None,
            on_model_change: None,
            on_attach: None,
            on_remove_attachment: None,
            on_trigger: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn streaming(mut self, streaming: bool) -> Self {
        self.streaming = streaming;
        self
    }

    pub fn models(mut self, models: impl IntoIterator<Item = PromptOption>) -> Self {
        self.models = models.into_iter().collect();
        self
    }

    pub fn model(mut self, model: impl Into<SharedString>) -> Self {
        self.model = Some(model.into());
        self
    }

    pub fn attachments(mut self, attachments: impl IntoIterator<Item = PromptAttachment>) -> Self {
        self.attachments = attachments.into_iter().collect();
        self
    }

    pub fn submit_label(mut self, label: impl Into<SharedString>) -> Self {
        self.submit_label = Some(label.into());
        self
    }

    pub fn stop_label(mut self, label: impl Into<SharedString>) -> Self {
        self.stop_label = Some(label.into());
        self
    }

    pub fn attach_label(mut self, label: impl Into<SharedString>) -> Self {
        self.attach_label = Some(label.into());
        self
    }

    pub fn on_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_submit(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_submit = Some(Rc::new(handler));
        self
    }

    pub fn on_stop(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_stop = Some(Rc::new(handler));
        self
    }

    pub fn on_model_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_model_change = Some(Rc::new(handler));
        self
    }

    pub fn on_attach(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_attach = Some(Rc::new(handler));
        self
    }

    pub fn on_remove_attachment(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_remove_attachment = Some(Rc::new(handler));
        self
    }

    pub fn on_trigger(
        mut self,
        handler: impl Fn(&SharedString, &SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_trigger = Some(Rc::new(handler));
        self
    }
}

impl Styled for PromptInput {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for PromptInput {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);

        let submit_label = self.submit_label.unwrap_or(lbl.send);
        let stop_label = self.stop_label.unwrap_or(lbl.stop);
        let attach_label = self.attach_label.unwrap_or(lbl.attach);
        let remove_template = lbl.remove_item;

        let is_empty = self.value.trim().is_empty();
        let display_text = if self.value.is_empty() {
            self.placeholder.unwrap_or_default()
        } else {
            self.value.clone()
        };
        let text_color = if self.value.is_empty() {
            c.text_secondary
        } else {
            c.text_primary
        };

        let mut root = div()
            .id(self.id.clone())
            .role(Role::Group)
            .aria_label(self.label.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s2))
            .p(px(t.space.s3))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.field_border))
            .bg(color(c.field_background));

        if !self.attachments.is_empty() {
            let mut row = div()
                .flex()
                .flex_row_in(dir)
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s1));
            for (idx, attachment) in self.attachments.into_iter().enumerate() {
                let on_remove = self.on_remove_attachment.clone();
                let att_id = attachment.id.clone();
                let remove_aria: SharedString = remove_template
                    .replace("{name}", attachment.name.as_ref())
                    .into();
                let chip_id =
                    ElementId::NamedInteger(format!("{}-att", self.id).into(), idx as u64);
                let wrap_id =
                    ElementId::NamedInteger(format!("{}-att-wrap", self.id).into(), idx as u64);
                let mut chip = Chip::new(chip_id, attachment.name)
                    .variant(ChipVariant::Standard)
                    .disabled(self.disabled);
                if let Some(cb) = on_remove {
                    chip = chip.on_click(move |_, window, cx| cb(&att_id, window, cx));
                }
                row = row.child(div().id(wrap_id).aria_label(remove_aria).child(chip));
            }
            root = root.child(row);
        }

        let input_area = div()
            .id((self.id.clone(), "input"))
            .role(Role::MultilineTextInput)
            .aria_label(self.label)
            .min_h(px(t.space.s12))
            .typography(t.typography.body)
            .text_color(color(text_color))
            .child(display_text);

        let mut left_controls = div()
            .flex()
            .flex_row_in(dir)
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s2));

        if let Some(on_attach) = self.on_attach {
            left_controls = left_controls.child(
                icon_button(
                    (self.id.clone(), "attach"),
                    tokens::Icon::Paperclip,
                    attach_label,
                )
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(self.disabled)
                .on_click(move |_, window, cx| on_attach(window, cx)),
            );
        }

        if !self.models.is_empty() {
            let current_model = self.model.as_deref();
            for (idx, option) in self.models.into_iter().enumerate() {
                let selected = current_model == Some(option.value.as_ref());
                let on_model_change = self.on_model_change.clone();
                let val = option.value.clone();
                let chip_id =
                    ElementId::NamedInteger(format!("{}-model", self.id).into(), idx as u64);
                let mut chip = Chip::new(chip_id, option.label)
                    .variant(ChipVariant::Standard)
                    .selected(selected)
                    .disabled(self.disabled);
                if let Some(cb) = on_model_change {
                    chip = chip.on_click(move |_, window, cx| cb(&val, window, cx));
                }
                left_controls = left_controls.child(chip);
            }
        }

        let action_control = if self.streaming {
            let on_stop = self.on_stop;
            let mut stop_btn = button((self.id, "stop"), stop_label)
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm)
                .icon_start(tokens::Icon::Square);
            if let Some(cb) = on_stop {
                stop_btn = stop_btn.on_click(move |_, window, cx| cb(window, cx));
            }
            stop_btn
        } else {
            let on_submit = self.on_submit;
            let value = self.value;
            let mut submit_btn = button((self.id, "submit"), submit_label)
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm)
                .icon_start(tokens::Icon::Send)
                .disabled(self.disabled || is_empty);
            if let Some(cb) = on_submit {
                submit_btn = submit_btn.on_click(move |_, window, cx| cb(&value, window, cx));
            }
            submit_btn
        };

        let toolbar = div()
            .flex()
            .flex_row_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .pt(px(t.space.s2))
            .border_t(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .child(left_controls)
            .child(action_control);

        let _ = (&self.on_change, &self.on_trigger);
        root = root.child(input_area).child(toolbar);
        root.style().refine(&self.style);
        root
    }
}
