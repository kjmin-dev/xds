use crate::TextField;
use gpui_kit::App;
use gpui_kit::AppContext as _;
use gpui_kit::ElementId;
use gpui_kit::Entity;
use gpui_kit::IntoElement;
use gpui_kit::Refineable as _;
use gpui_kit::RenderOnce;
use gpui_kit::SharedString;
use gpui_kit::StyleRefinement;
use gpui_kit::Styled;
use gpui_kit::Subscription;
use gpui_kit::Window;
use gpui_kit::component::input::InputEvent;
use gpui_kit::component::input::InputState;
use gpui_kit::prelude::FluentBuilder as _;
use std::rc::Rc;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum PinInputType {
    #[default]
    Numeric,
    Alphanumeric,
}
type PinHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;
struct PinState {
    input: Entity<InputState>,
    source: SharedString,
    length: usize,
    kind: PinInputType,
    mask: bool,
    disabled: bool,
    on_change: Option<PinHandler>,
    on_complete: Option<PinHandler>,
    _subscription: Subscription,
}
fn normalize(text: &str, length: usize, kind: PinInputType) -> SharedString {
    text.chars()
        .filter(|c| {
            c.is_ascii_digit() || kind == PinInputType::Alphanumeric && c.is_ascii_alphabetic()
        })
        .take(length)
        .collect::<String>()
        .into()
}
#[derive(IntoElement)]
pub struct PinInput {
    id: ElementId,
    label: SharedString,
    value: SharedString,
    length: usize,
    kind: PinInputType,
    mask: bool,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_change: Option<PinHandler>,
    on_complete: Option<PinHandler>,
    style: StyleRefinement,
}
impl PinInput {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: SharedString::default(),
            length: 6,
            kind: PinInputType::Numeric,
            mask: false,
            description: None,
            error: None,
            disabled: false,
            on_change: None,
            on_complete: None,
            style: StyleRefinement::default(),
        }
    }
    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = value.into();
        self
    }
    pub const fn length(mut self, length: usize) -> Self {
        self.length = length;
        self
    }
    pub const fn input_type(mut self, kind: PinInputType) -> Self {
        self.kind = kind;
        self
    }
    pub const fn mask(mut self, mask: bool) -> Self {
        self.mask = mask;
        self
    }
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
    pub fn error(mut self, error: Option<impl Into<SharedString>>) -> Self {
        self.error = error.map(Into::into);
        self
    }
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
    pub fn on_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
    pub fn on_complete(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_complete = Some(Rc::new(handler));
        self
    }
}
impl Styled for PinInput {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
impl RenderOnce for PinInput {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        debug_assert!(
            (1..=32).contains(&self.length),
            "PinInput length must be from 1 to 32"
        );
        let length = self.length.clamp(1, 32);
        let normalized = normalize(&self.value, length, self.kind);
        let state = window.use_keyed_state((self.id, "pin-input"), cx, |window, cx| {
            let input = cx.new(|cx| {
                InputState::new(window, cx)
                    .default_value(normalized.clone())
                    .masked(self.mask)
            });
            let subscription = cx.subscribe_in(
                &input,
                window,
                |state: &mut PinState, _, event: &InputEvent, window, cx| {
                    if state.disabled || !matches!(event, InputEvent::Change) {
                        return;
                    }
                    let text = state.input.read(cx).value();
                    let next = normalize(&text, state.length, state.kind);
                    if next != text {
                        state
                            .input
                            .update(cx, |input, cx| input.set_value(next.clone(), window, cx));
                    }
                    if next != state.source {
                        state.source = next.clone();
                        if let Some(handler) = &state.on_change {
                            handler(&next, window, cx);
                        }
                        if next.len() == state.length
                            && let Some(handler) = &state.on_complete
                        {
                            handler(&next, window, cx);
                        }
                        cx.notify();
                    }
                },
            );
            PinState {
                input,
                source: normalized.clone(),
                length,
                kind: self.kind,
                mask: self.mask,
                disabled: self.disabled,
                on_change: None,
                on_complete: None,
                _subscription: subscription,
            }
        });
        let input = state.update(cx, |state, cx| {
            let constraint_changed = state.length != length || state.kind != self.kind;
            if state.source != normalized || constraint_changed {
                state.input.update(cx, |input, cx| {
                    input.set_value(normalized.clone(), window, cx);
                });
                state.source = normalized;
            }
            if state.mask != self.mask {
                state
                    .input
                    .update(cx, |input, cx| input.set_masked(self.mask, window, cx));
                state.mask = self.mask;
            }
            state.length = length;
            state.kind = self.kind;
            state.disabled = self.disabled;
            state.on_change = self.on_change;
            state.on_complete = self.on_complete;
            state.input.clone()
        });
        let mut field = TextField::new(self.label, &input)
            .disabled(self.disabled)
            .when_some(self.description, |field, text| field.description(text))
            .error(self.error);
        field.style().refine(&self.style);
        field
    }
}
