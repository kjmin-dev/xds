//! Transport-agnostic chat composer supporting multiline input, attachments, model selection,
//! mention/slash trigger callbacks, and submit/stop toggle.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::component::input::{Enter, InputEvent, Textarea, TextareaState};
use gpui_kit::component::{Sizable as _, Size};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, AppContext as _, Context, ElementId, Entity, EntityInputHandler as _, Focusable as _,
    InteractiveElement as _, IntoElement, MouseButton, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Subscription, Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::Menu;
use crate::MenuItem;
use crate::TypographyExt as _;
use crate::base::ext::*;
use crate::button;
use crate::components::field_frame;
use crate::controls::composes;
use crate::controls::removable_tag;
use crate::direction;
use crate::icon_button;
use crate::labels;
use crate::theme::theme;

/// The lines the field shows with little text in it, and the most it grows to before it scrolls.
const ROWS: (usize, usize) = (2, 8);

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
    pub label: SharedString,
}

impl PromptAttachment {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
        }
    }
}

type StringHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;
type ActionHandler = Rc<dyn Fn(&mut Window, &mut App)>;
type TriggerHandler = Rc<dyn Fn(&SharedString, &SharedString, &mut Window, &mut App)>;

/// Transport-agnostic chat composer with attachments, model selector, and submit/stop control.
///
/// The app holds the text: the field shows `value`, and reports what is typed through
/// `on_change`. An app that does not give the new text back takes the change away again.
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

    /// Called with the whole text each time it changes.
    pub fn on_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    /// Called with the text by the submit button and by Enter, unless there is none.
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

    /// Called as the text changes while the caret is in a word that begins with `@` or `/`, with
    /// that character and what of the word is before the caret.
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

/// The `@` or `/` that begins the word before the caret, and the rest of that word.
fn trigger_before(text: &str) -> Option<(SharedString, SharedString)> {
    let word = text.rsplit(char::is_whitespace).next()?;
    let (trigger, query) = word.split_at_checked(1)?;
    matches!(trigger, "@" | "/").then(|| (trigger.to_owned().into(), query.to_owned().into()))
}

/// Where the caret goes when the app changes the text: before the text it was before, as when a
/// mention was completed, or at the end if it was there; else where it was.
fn caret_after(old: &str, caret: usize, new: &str) -> usize {
    match old.get(caret..) {
        Some(rest) if new.ends_with(rest) => new.len() - rest.len(),
        _ => new.floor_char_boundary(caret),
    }
}

fn can_submit(text: &str, disabled: bool, streaming: bool) -> bool {
    !disabled && !streaming && !text.trim().is_empty()
}

/// What a composer keeps from frame to frame: its field, and what the app gave for it last.
struct Composer {
    field: Entity<TextareaState>,
    placeholder: SharedString,
    disabled: bool,
    streaming: bool,
    on_change: Option<StringHandler>,
    on_submit: Option<StringHandler>,
    on_trigger: Option<TriggerHandler>,
    _events: Subscription,
}

impl Composer {
    fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let field = cx.new(|cx| {
            TextareaState::new(window, cx)
                .auto_grow(ROWS.0, ROWS.1)
                .submit_on_enter(true)
        });
        let events = cx.subscribe_in(&field, window, Self::on_field_event);
        Self {
            field,
            placeholder: SharedString::default(),
            disabled: false,
            streaming: false,
            on_change: None,
            on_submit: None,
            on_trigger: None,
            _events: events,
        }
    }

    fn on_field_event(
        &mut self,
        field: &Entity<TextareaState>,
        event: &InputEvent,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        let text = field.read(cx).value();
        match event {
            InputEvent::Change => {
                let caret = field.read(cx).cursor();
                if let Some(on_change) = &self.on_change {
                    on_change(&text, window, cx);
                }
                if let Some(on_trigger) = &self.on_trigger
                    && let Some((trigger, query)) = text.get(..caret).and_then(trigger_before)
                {
                    on_trigger(&trigger, &query, window, cx);
                }
            }
            InputEvent::PressEnter { shift: false, .. } => {
                if can_submit(&text, self.disabled, self.streaming)
                    && let Some(on_submit) = &self.on_submit
                {
                    on_submit(&text, window, cx);
                }
            }
            InputEvent::PressEnter { .. } | InputEvent::Focus | InputEvent::Blur => {}
        }
    }

    /// Sends what the field shows, as the send button is pressed. A word an input method still
    /// composes is part of it, and the app has not heard of it: it does first, as when the word
    /// is chosen.
    fn send(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let (text, composed) = self.field.update(cx, |field, cx| {
            let composed = field.marked_text_range(window, cx).is_some();
            if composed {
                field.unmark_text(window, cx);
            }
            (field.value(), composed)
        });
        if composed && let Some(on_change) = &self.on_change {
            on_change(&text, window, cx);
        }
        if can_submit(&text, self.disabled, self.streaming)
            && let Some(on_submit) = &self.on_submit
        {
            on_submit(&text, window, cx);
        }
    }

    /// Shows the app's text, and leaves the caret alone when that is what the field has.
    fn show(
        &mut self,
        value: &SharedString,
        placeholder: SharedString,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        let given = (self.placeholder != placeholder).then(|| placeholder.clone());
        self.placeholder = placeholder;
        self.field.update(cx, |field, cx| {
            if let Some(placeholder) = given {
                field.set_placeholder(placeholder, window, cx);
            }
            // The field reports a word of an input method when it is chosen. Before that the app
            // does not have it, and its text would take the word away from the person who composes it.
            if field.marked_text_range(window, cx).is_some() {
                return;
            }
            let shown = field.value();
            if shown != *value {
                let caret = caret_after(&shown, field.cursor(), value);
                field.set_value(value.clone(), window, cx);
                field.set_selected_range(caret..caret, cx);
            }
        });
    }
}

impl RenderOnce for PromptInput {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let lbl = labels(cx);
        let id = self.id;
        let disabled = self.disabled;

        let composer = window.use_keyed_state((id.clone(), "composer"), cx, Composer::new);
        let field = composer.update(cx, |composer, cx| {
            composer.disabled = disabled;
            composer.streaming = self.streaming;
            composer.on_change = self.on_change;
            composer.on_submit = self.on_submit;
            composer.on_trigger = self.on_trigger;
            composer.show(
                &self.value,
                self.placeholder.unwrap_or_default(),
                window,
                cx,
            );
            composer.field.clone()
        });
        let focused = !disabled && field.focus_handle(cx).is_focused(window);

        let attachments = self
            .attachments
            .into_iter()
            .map(|attachment| {
                let name = lbl.remove_item.replace("{name}", &attachment.label).into();
                let on_remove = self.on_remove_attachment.clone();
                removable_tag(
                    (id.clone(), format!("remove-{}", attachment.id)).into(),
                    attachment.label,
                    name,
                    disabled || on_remove.is_none(),
                    move |window, cx| {
                        if let Some(on_remove) = &on_remove {
                            on_remove(&attachment.id, window, cx);
                        }
                    },
                    window,
                    cx,
                )
            })
            .collect::<Vec<_>>();

        let input = div()
            .id((id.clone(), "input"))
            .capture_action({
                let field = field.clone();
                move |_: &Enter, window, cx| {
                    // Enter takes the word an input method offers: it neither sends the text
                    // nor starts a line.
                    if composes(&field, window, cx) {
                        cx.stop_propagation();
                    }
                }
            })
            // The field lets an Enter that submits go on to what holds it. It was answered here.
            .on_action(|_: &Enter, _, _| {})
            .child(
                Textarea::new(&field)
                    .appearance(false)
                    // The size whose inset around the text is `space.2`.
                    .with_size(Size::Small)
                    .aria_label(self.label.clone())
                    .disabled(disabled)
                    .w_full()
                    .typography(t.typography.body),
            );

        let model = (!self.models.is_empty()).then(|| {
            let chosen = self.model.as_ref();
            let shown = self
                .models
                .iter()
                .find(|option| Some(&option.value) == chosen)
                .map_or_else(|| lbl.model.clone(), |option| option.label.clone());
            let menu = Menu::new((id.clone(), "model"), lbl.model.clone()).trigger(
                button((id.clone(), "model-button"), shown)
                    .named(lbl.model)
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .icon_end(tokens::Icon::ChevronsUpDown)
                    .disabled(disabled),
            );
            self.models.iter().fold(menu, |menu, option| {
                let on_model_change = self.on_model_change.clone();
                let value = option.value.clone();
                menu.item(
                    MenuItem::new(option.label.clone())
                        .selected(Some(&option.value) == chosen)
                        .on_select(move |_, window, cx| {
                            if let Some(on_model_change) = &on_model_change {
                                on_model_change(&value, window, cx);
                            }
                        }),
                )
            })
        });
        let leading = div()
            .flex()
            .flex_row_in(dir)
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s2))
            .when_some(self.on_attach, |leading, on_attach| {
                leading.child(
                    icon_button(
                        (id.clone(), "attach"),
                        tokens::Icon::Paperclip,
                        self.attach_label.unwrap_or(lbl.attach),
                    )
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .disabled(disabled)
                    .on_click(move |_, window, cx| on_attach(window, cx)),
                )
            })
            .children(model);
        let action = if self.streaming {
            button((id.clone(), "stop"), self.stop_label.unwrap_or(lbl.stop))
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm)
                .icon_start(tokens::Icon::Square)
                .when_some(self.on_stop, |stop, on_stop| {
                    stop.on_click(move |_, window, cx| on_stop(window, cx))
                })
        } else {
            // What the field shows, which is ahead of the app's text while a word is composed.
            let text = field.read(cx).value();
            button(
                (id.clone(), "submit"),
                self.submit_label.unwrap_or(lbl.send),
            )
            .variant(ButtonVariant::Primary)
            .control_size(ControlSize::Sm)
            .icon_start(tokens::Icon::Send)
            .disabled(!can_submit(&text, disabled, false))
            .on_click(move |_, window, cx| {
                composer.update(cx, |composer, cx| composer.send(window, cx));
            })
        };
        // The field keeps `space.2` of its own around the text, and the frame lines what is
        // above and under it up with the text.
        let aligned = || {
            div()
                .flex()
                .flex_row_in(dir)
                .items_center()
                .gap(px(t.space.s2))
                .px(px(t.space.s2))
        };
        let mut root = field_frame(false, disabled, focused, px(t.radius.md), window, cx)
            .id(id)
            .role(Role::Group)
            .aria_label(self.label)
            .flex_col()
            .gap(px(t.space.s1))
            .p(px(t.space.s1))
            .when(!disabled, |frame| {
                frame.on_mouse_down(MouseButton::Left, move |_, window, cx| {
                    // A button in the composer keeps the press for itself.
                    if window.default_prevented() {
                        return;
                    }
                    field.update(cx, |field, cx| field.focus(window, cx));
                    window.prevent_default();
                })
            })
            .when(!attachments.is_empty(), |frame| {
                frame.child(
                    aligned()
                        .flex_wrap()
                        .pt(px(t.space.s1))
                        .children(attachments),
                )
            })
            .child(input)
            .child(
                aligned()
                    .justify_between()
                    .pb(px(t.space.s1))
                    .child(leading)
                    .child(action),
            );
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::{caret_after, trigger_before};

    fn trigger(text: &str) -> Option<(String, String)> {
        trigger_before(text).map(|(trigger, query)| (trigger.to_string(), query.to_string()))
    }

    #[test]
    fn a_trigger_begins_the_word_before_the_caret() {
        let found = |trigger: &str, query: &str| Some((trigger.to_owned(), query.to_owned()));
        assert_eq!(trigger("/"), found("/", ""));
        assert_eq!(trigger("ask @ada"), found("@", "ada"));
        assert_eq!(trigger("one\n/fix"), found("/", "fix"));
        assert_eq!(trigger("ada@example"), None);
        assert_eq!(trigger("either/or"), None);
        assert_eq!(trigger("@ada "), None);
        assert_eq!(trigger("ü"), None);
        assert_eq!(trigger(""), None);
    }

    #[test]
    fn the_caret_stays_by_the_text_it_was_before() {
        // The app cleared the text, or added to its end.
        assert_eq!(caret_after("sent", 4, ""), 0);
        assert_eq!(caret_after("ask", 3, "ask Ada"), 7);
        // It completed a mention in the middle.
        assert_eq!(caret_after("ask @a now", 6, "ask @ada now"), 8);
        // It wrote the text in another way.
        assert_eq!(caret_after("abc", 1, "ABC"), 1);
        assert_eq!(caret_after("abc", 1, "é"), 0);
    }
}
