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
    crate::calendar_locale::CalendarLocale::from_tag(tag).number_separators()
}

fn normalize_zero(value: f64) -> f64 {
    if value == 0.0 { 0.0 } else { value }
}

fn format(value: Option<f64>, locale: &str) -> String {
    value.map_or_default(|value| {
        normalize_zero(value)
            .to_string()
            .replace('.', separators(locale).0)
    })
}
#[derive(Debug, PartialEq)]
enum NumberEdit {
    Empty,
    Value(f64),
    Invalid,
}
fn parse(text: &str, locale: &str) -> NumberEdit {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return NumberEdit::Empty;
    }
    let (negative, rest) = if let Some(rest) = trimmed
        .strip_prefix('-')
        .or_else(|| trimmed.strip_prefix('\u{2212}'))
    {
        (true, rest)
    } else if let Some(rest) = trimmed.strip_prefix('+') {
        (false, rest)
    } else {
        (false, trimmed)
    };
    let (decimal, group) = separators(locale);
    let (int_part, frac_part) = if !decimal.is_empty()
        && let Some((head, tail)) = rest.split_once(decimal)
    {
        if tail.contains(decimal) {
            return NumberEdit::Invalid;
        }
        (head, Some(tail))
    } else {
        (rest, None)
    };
    if let Some(frac) = frac_part
        && !frac.chars().all(|c| c.is_ascii_digit())
    {
        return NumberEdit::Invalid;
    }
    let digits = if group.is_empty() {
        if !int_part.chars().all(|c| c.is_ascii_digit()) {
            return NumberEdit::Invalid;
        }
        int_part.to_owned()
    } else {
        let groups: Vec<&str> = if group.chars().all(char::is_whitespace) {
            int_part
                .split(|c: char| {
                    c == ' ' || c == '\u{00a0}' || c == '\u{202f}' || group.contains(c)
                })
                .collect()
        } else {
            int_part.split(group).collect()
        };
        if groups.len() == 1 {
            if !groups[0].chars().all(|c| c.is_ascii_digit()) {
                return NumberEdit::Invalid;
            }
            groups[0].to_owned()
        } else {
            if !groups
                .iter()
                .all(|part| part.chars().all(|c| c.is_ascii_digit()))
                || !(1..=3).contains(&groups[0].len())
                || groups[1..].iter().any(|part| part.len() != 3)
            {
                return NumberEdit::Invalid;
            }
            groups.concat()
        }
    };
    if digits.is_empty() && frac_part.is_none_or(str::is_empty) {
        return NumberEdit::Invalid;
    }
    let mut canonical = String::new();
    if negative {
        canonical.push('-');
    }
    canonical.push_str(&digits);
    if let Some(frac) = frac_part {
        canonical.push('.');
        canonical.push_str(frac);
    }
    match canonical.parse::<f64>() {
        Ok(value) if value.is_finite() => NumberEdit::Value(normalize_zero(value)),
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
    normalize_zero(
        ((raw * scale).round() / scale).clamp(min.unwrap_or(f64::MIN), max.unwrap_or(f64::MAX)),
    )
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
        let next = value.map(|value| {
            normalize_zero(value.clamp(self.min.unwrap_or(f64::MIN), self.max.unwrap_or(f64::MAX)))
        });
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
        let current = match parse(&self.input.read(cx).value(), &self.locale) {
            NumberEdit::Value(value) => Some(value),
            NumberEdit::Empty => None,
            NumberEdit::Invalid => self.source.or(self.given),
        };
        let next = Some(step_value(
            current, direction, self.step, self.min, self.max,
        ));
        let text = format(next, &self.locale);
        self.input
            .update(cx, |input, cx| input.set_value(text, window, cx));
        self.change(next, window, cx);
        self.given = next;
        if next != self.committed {
            self.committed = next;
            if let Some(handler) = &self.on_commit {
                handler(&next, window, cx);
            }
        }
    }
    fn revert(&mut self, window: &mut Window, cx: &mut Context<Self>) -> bool {
        if self.disabled {
            return false;
        }
        let text = format(self.committed, &self.locale);
        let dirty = self.source != self.committed || self.input.read(cx).value().as_ref() != text;
        if !dirty {
            return false;
        }
        self.input
            .update(cx, |input, cx| input.set_value(text, window, cx));
        self.change(self.committed, window, cx);
        self.given = self.committed;
        true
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
        debug_assert!(
            self.value.is_none_or(f64::is_finite)
                && self.step.is_finite()
                && self.step > 0.0
                && self.min.is_none_or(f64::is_finite)
                && self.max.is_none_or(f64::is_finite)
                && self.min.unwrap_or(f64::MIN) <= self.max.unwrap_or(f64::MAX),
            "invalid NumberField bounds or step"
        );
        let value = self
            .value
            .filter(|value| value.is_finite())
            .map(normalize_zero);
        let step = if self.step.is_finite() && self.step > 0.0 {
            self.step
        } else {
            1.0
        };
        let min = self.min.filter(|min| min.is_finite());
        let max = self
            .max
            .filter(|max| max.is_finite())
            .map(|max| min.map_or(max, |min| max.max(min)));
        let state = window.use_keyed_state((self.id.clone(), "number-field"), cx, |window, cx| {
            let input =
                cx.new(|cx| InputState::new(window, cx).default_value(format(value, &self.locale)));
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
                source: value,
                given: value,
                committed: value,
                min,
                max,
                step,
                locale: self.locale.clone(),
                disabled: self.disabled,
                on_change: None,
                on_commit: None,
                _subscription: subscription,
            }
        });
        let input = state.update(cx, |state, cx| {
            if state.source != value || state.locale != self.locale {
                let text = format(value, &self.locale);
                state
                    .input
                    .update(cx, |input, cx| input.set_value(text, window, cx));
                if state.source != value {
                    state.committed = value;
                }
                state.source = value;
            }
            state.given = value;
            state.min = min;
            state.max = max;
            state.step = step;
            state.locale = self.locale;
            state.disabled = self.disabled;
            state.on_change = self.on_change;
            state.on_commit = self.on_commit;
            state.input.clone()
        });
        let labels = labels(cx);
        let decrease = state.clone();
        let increase = state.clone();
        let disabled = self.disabled;
        let field = TextField::new(self.label, &input)
            .disabled(disabled)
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
                .disabled(disabled || value.zip(min).is_some_and(|(value, min)| value <= min))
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
                .disabled(disabled || value.zip(max).is_some_and(|(value, max)| value >= max))
                .on_click(move |_, window, cx| {
                    increase.update(cx, |state, cx| state.move_by(1.0, window, cx));
                }),
            );
        let mut root = div().child(field).on_key_down(move |event, window, cx| {
            if disabled || event.keystroke.modifiers.modified() {
                return;
            }
            match event.keystroke.key.as_str() {
                "up" => {
                    state.update(cx, |state, cx| state.move_by(1.0, window, cx));
                    cx.stop_propagation();
                }
                "down" => {
                    state.update(cx, |state, cx| state.move_by(-1.0, window, cx));
                    cx.stop_propagation();
                }
                "escape" if state.update(cx, |state, cx| state.revert(window, cx)) => {
                    cx.stop_propagation();
                }
                _ => {}
            }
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
        let zero = step_value(Some(-0.1), 1.0, 0.1, None, None);
        assert_eq!(zero.to_bits(), 0.0_f64.to_bits());
        let clamped_zero = step_value(Some(-1.0), 1.0, 1.0, None, Some(-0.0));
        assert_eq!(clamped_zero.to_bits(), 0.0_f64.to_bits());
    }
    // behavior: NumberField.readsSeparators
    #[test]
    fn parse_handles_separators_minus_and_negative_zero() {
        assert_eq!(parse("1,2.3", "de-DE"), NumberEdit::Invalid);
        assert_eq!(parse("1.5", "de-DE"), NumberEdit::Invalid);
        assert_eq!(parse("1..000", "de-DE"), NumberEdit::Invalid);
        assert_eq!(parse("1.234,5", "de-DE"), NumberEdit::Value(1234.5));
        assert_eq!(parse("1,5", "en-US"), NumberEdit::Invalid);
        assert_eq!(parse("1,234.5", "en-US"), NumberEdit::Value(1234.5));
        assert_eq!(parse("1,23.5", "en-US"), NumberEdit::Invalid);
        assert_eq!(parse("1 234,5", "fr-FR"), NumberEdit::Value(1234.5));
        assert_eq!(parse("1\u{00a0}234,5", "fr-FR"), NumberEdit::Value(1234.5));
        assert_eq!(parse("1\u{202f}234,5", "fr-FR"), NumberEdit::Value(1234.5));
        assert_eq!(parse("\u{2212}12.5", "en-US"), NumberEdit::Value(-12.5));
        assert_eq!(parse("\u{2212}1,5", "de-DE"), NumberEdit::Value(-1.5));
        for zero_text in ["-0", "-0.0", "\u{2212}0", "\u{2212}0.0"] {
            assert_eq!(
                match parse(zero_text, "en-US") {
                    NumberEdit::Value(value) => Some(value.to_bits()),
                    _ => None,
                },
                Some(0.0_f64.to_bits()),
                "{zero_text}"
            );
        }
    }
}
