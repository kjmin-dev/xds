use crate::ButtonVariant;
use crate::ControlSize;
use crate::TextField;
use crate::icon_button;
use crate::labels;
use crate::tokens;
use gpui_kit::App;
use gpui_kit::AppContext as _;
use gpui_kit::Context;
use gpui_kit::ElementId;
use gpui_kit::Entity;
use gpui_kit::InteractiveElement as _;
use gpui_kit::IntoElement;
use gpui_kit::ParentElement as _;
use gpui_kit::Refineable as _;
use gpui_kit::RenderOnce;
use gpui_kit::SharedString;
use gpui_kit::StyleRefinement;
use gpui_kit::Styled;
use gpui_kit::Subscription;
use gpui_kit::Window;
use gpui_kit::component::input::InputEvent;
use gpui_kit::component::input::InputState;
use gpui_kit::div;
use gpui_kit::prelude::FluentBuilder as _;
use std::rc::Rc;

type NumberHandler = Rc<dyn Fn(&Option<f64>, &mut Window, &mut App)>;

fn separators(tag: &str) -> (&'static str, &'static str) {
    crate::date_picker::CalendarLocale::from_tag(tag).number_separators()
}

fn format(value: Option<f64>, locale: &str) -> String {
    value.map_or_default(|value| value.to_string().replace('.', separators(locale).0))
}
#[derive(Debug, PartialEq)]
enum NumberEdit {
    Empty,
    Value(f64),
    Invalid,
}
fn parse(text: &str, locale: &str) -> NumberEdit {
    if text.trim().is_empty() {
        return NumberEdit::Empty;
    }
    let (decimal, group) = separators(locale);
    let text = if group.is_empty() {
        text.to_owned()
    } else {
        text.replace(group, "")
    };
    match text.replace(decimal, ".").trim().parse::<f64>() {
        Ok(value) if value.is_finite() => NumberEdit::Value(value),
        _ => NumberEdit::Invalid,
    }
}

fn step_value(
    value: Option<f64>,
    direction: f64,
    step: f64,
    min: Option<f64>,
    max: Option<f64>,
) -> f64 {
    let raw = value.map_or(0.0, |value| value + direction * step);
    let scale = 10_f64.powf((14.0 - raw.abs().max(1.0).log10().floor()).clamp(0.0, 15.0));
    ((raw * scale).round() / scale).clamp(min.unwrap_or(f64::MIN), max.unwrap_or(f64::MAX))
}
struct NumberState {
    input: Entity<InputState>,
    source: Option<f64>,
    given: Option<f64>,
    committed: Option<f64>,
    min: Option<f64>,
    max: Option<f64>,
    step: f64,
    locale: String,
    disabled: bool,
    on_change: Option<NumberHandler>,
    on_commit: Option<NumberHandler>,
    _subscription: Subscription,
}
impl NumberState {
    fn change(&mut self, next: Option<f64>, window: &mut Window, cx: &mut Context<Self>) {
        self.source = next;
        if next != self.given
            && let Some(handler) = &self.on_change
        {
            handler(&next, window, cx);
        }
        cx.notify();
    }
    fn commit(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        if self.disabled {
            return;
        }
        let value = match parse(&self.input.read(cx).value(), &self.locale) {
            NumberEdit::Empty => None,
            NumberEdit::Value(value) => Some(value),
            NumberEdit::Invalid => self.given,
        };
        let next = value
            .map(|value| value.clamp(self.min.unwrap_or(f64::MIN), self.max.unwrap_or(f64::MAX)));
        let text = format(next, &self.locale);
        self.input
            .update(cx, |input, cx| input.set_value(text, window, cx));
        self.change(next, window, cx);
        if next != self.committed {
            self.committed = next;
            if let Some(handler) = &self.on_commit {
                handler(&next, window, cx);
            }
        }
    }
    fn move_by(&mut self, direction: f64, window: &mut Window, cx: &mut Context<Self>) {
        if self.disabled {
            return;
        }
        let next = Some(step_value(
            self.given, direction, self.step, self.min, self.max,
        ));
        let text = format(next, &self.locale);
        self.input
            .update(cx, |input, cx| input.set_value(text, window, cx));
        self.change(next, window, cx);
        if next != self.committed {
            self.committed = next;
            if let Some(handler) = &self.on_commit {
                handler(&next, window, cx);
            }
        }
    }
}

#[derive(IntoElement)]
pub struct NumberField {
    id: ElementId,
    label: SharedString,
    value: Option<f64>,
    min: Option<f64>,
    max: Option<f64>,
    step: f64,
    locale: String,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    increment_label: Option<SharedString>,
    decrement_label: Option<SharedString>,
    on_change: Option<NumberHandler>,
    on_commit: Option<NumberHandler>,
    style: StyleRefinement,
}
impl NumberField {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: None,
            min: None,
            max: None,
            step: 1.0,
            locale: "en-US".into(),
            description: None,
            error: None,
            disabled: false,
            increment_label: None,
            decrement_label: None,
            on_change: None,
            on_commit: None,
            style: StyleRefinement::default(),
        }
    }
    pub const fn value(mut self, value: Option<f64>) -> Self {
        self.value = value;
        self
    }
    pub const fn min(mut self, min: f64) -> Self {
        self.min = Some(min);
        self
    }
    pub const fn max(mut self, max: f64) -> Self {
        self.max = Some(max);
        self
    }
    pub const fn step(mut self, step: f64) -> Self {
        self.step = step;
        self
    }
    pub fn locale(mut self, locale: impl Into<String>) -> Self {
        self.locale = locale.into();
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
    pub fn increment_label(mut self, label: impl Into<SharedString>) -> Self {
        self.increment_label = Some(label.into());
        self
    }
    pub fn decrement_label(mut self, label: impl Into<SharedString>) -> Self {
        self.decrement_label = Some(label.into());
        self
    }
    pub fn on_change(
        mut self,
        handler: impl Fn(&Option<f64>, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
    pub fn on_commit(
        mut self,
        handler: impl Fn(&Option<f64>, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_commit = Some(Rc::new(handler));
        self
    }
}
impl Styled for NumberField {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
impl RenderOnce for NumberField {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        assert!(
            self.value.is_none_or(f64::is_finite)
                && self.step.is_finite()
                && self.step > 0.0
                && self.min.is_none_or(f64::is_finite)
                && self.max.is_none_or(f64::is_finite)
                && self.min.unwrap_or(f64::MIN) <= self.max.unwrap_or(f64::MAX),
            "invalid NumberField bounds or step"
        );
        let state = window.use_keyed_state((self.id.clone(), "number-field"), cx, |window, cx| {
            let input = cx.new(|cx| {
                InputState::new(window, cx).default_value(format(self.value, &self.locale))
            });
            let subscription = cx.subscribe_in(
                &input,
                window,
                |state: &mut NumberState, _, event: &InputEvent, window, cx| {
                    if state.disabled {
                        return;
                    }
                    match event {
                        InputEvent::Change => {
                            match parse(&state.input.read(cx).value(), &state.locale) {
                                NumberEdit::Value(value) => state.change(Some(value), window, cx),
                                NumberEdit::Empty => state.change(None, window, cx),
                                NumberEdit::Invalid => {}
                            }
                        }
                        InputEvent::Blur | InputEvent::PressEnter { .. } => {
                            state.commit(window, cx);
                        }
                        InputEvent::Focus => {}
                    }
                },
            );
            NumberState {
                input,
                source: self.value,
                given: self.value,
                committed: self.value,
                min: self.min,
                max: self.max,
                step: self.step,
                locale: self.locale.clone(),
                disabled: self.disabled,
                on_change: None,
                on_commit: None,
                _subscription: subscription,
            }
        });
        let input = state.update(cx, |state, cx| {
            if state.source != self.value || state.locale != self.locale {
                let text = format(self.value, &self.locale);
                state
                    .input
                    .update(cx, |input, cx| input.set_value(text, window, cx));
                state.source = self.value;
            }
            state.given = self.value;
            state.min = self.min;
            state.max = self.max;
            state.step = self.step;
            state.locale = self.locale;
            state.disabled = self.disabled;
            state.on_change = self.on_change;
            state.on_commit = self.on_commit;
            state.input.clone()
        });
        let labels = labels(cx);
        let decrease = state.clone();
        let increase = state.clone();
        let field = TextField::new(self.label, &input)
            .disabled(self.disabled)
            .when_some(self.description, |field, text| field.description(text))
            .error(self.error)
            .leading(
                icon_button(
                    (self.id.clone(), "decrement"),
                    tokens::Icon::Minus,
                    self.decrement_label.unwrap_or(labels.decrement),
                )
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Md)
                .disabled(
                    self.disabled
                        || self
                            .value
                            .zip(self.min)
                            .is_some_and(|(value, min)| value <= min),
                )
                .on_click(move |_, window, cx| {
                    decrease.update(cx, |state, cx| state.move_by(-1.0, window, cx));
                }),
            )
            .trailing(
                icon_button(
                    (self.id.clone(), "increment"),
                    tokens::Icon::Plus,
                    self.increment_label.unwrap_or(labels.increment),
                )
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Md)
                .disabled(
                    self.disabled
                        || self
                            .value
                            .zip(self.max)
                            .is_some_and(|(value, max)| value >= max),
                )
                .on_click(move |_, window, cx| {
                    increase.update(cx, |state, cx| state.move_by(1.0, window, cx));
                }),
            );
        let mut root = div().child(field).on_key_down(move |event, window, cx| {
            let direction = match event.keystroke.key.as_str() {
                "up" => 1.0,
                "down" => -1.0,
                _ => return,
            };
            state.update(cx, |state, cx| state.move_by(direction, window, cx));
            cx.stop_propagation();
        });
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::NumberEdit;
    use super::format;
    use super::parse;
    use super::step_value;
    #[test]
    fn localized_edits_and_empty_values() {
        assert_eq!(parse("", "en-US"), NumberEdit::Empty);
        assert_eq!(parse("-", "en-US"), NumberEdit::Invalid);
        assert_eq!(parse("1,5", "de-DE"), NumberEdit::Value(1.5));
        assert_eq!(parse("12abc", "en-US"), NumberEdit::Invalid);
        assert_eq!(parse("NaN", "en-US"), NumberEdit::Invalid);
        assert_eq!(format(Some(1.5), "de-DE"), "1,5");
        assert_eq!(parse("1,5", "de"), NumberEdit::Value(1.5));
    }
    #[test]
    fn steps_are_decimal_and_bounded() {
        assert_eq!(step_value(Some(0.1), 1.0, 0.2, None, None), 0.3);
        assert_eq!(step_value(None, 1.0, 0.1, Some(1.0), Some(3.0)), 1.0);
        assert_eq!(step_value(Some(3.0), 1.0, 0.1, Some(0.0), Some(3.0)), 3.0);
    }
}
