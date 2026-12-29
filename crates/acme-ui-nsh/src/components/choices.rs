//! What the fields that hold a choice share: the lines of a [`Select`](crate::Select)'s and a
//! [`Combobox`](crate::Combobox)'s list, each group of options under its name, the keys that move
//! through them, and the field itself with the control that takes its choice away.

use std::collections::HashMap;
use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use nsh_core::prelude::*;
use nsh_core::time::Instant;

use crate::a11y::Said;
use crate::components::media::{IconSize, icon};
use crate::components::pickers::{SelectOption, fold_search};
use crate::components::sheet::capped_height;
use crate::labels::labels;
use crate::theme::{Input, TypographyExt as _, input, sizes, theme, token_color};

/// A line of a list of options.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum OptionLine {
    /// The name of the group whose options follow, or none over those that have no group.
    Group(Option<SharedString>),
    /// An option, by its place among those given.
    Option(usize),
    /// The offer to create an option of this name.
    New(SharedString),
}

/// The options at `found` as they are listed: those of a group together under its name, where the
/// first of them stands. The same as the web's `listedOptions` and `optionSections`.
pub(crate) fn option_lines(
    options: &[SelectOption],
    found: impl IntoIterator<Item = usize>,
) -> Vec<OptionLine> {
    let mut groups: Vec<(&Option<SharedString>, Vec<OptionLine>)> = Vec::new();
    let mut places: HashMap<&Option<SharedString>, usize> = HashMap::new();
    for index in found {
        let group = &options[index].group;
        let place = *places.entry(group).or_insert_with(|| {
            groups.push((group, Vec::new()));
            groups.len() - 1
        });
        groups[place].1.push(OptionLine::Option(index));
    }
    let mut lines = Vec::new();
    for (name, options) in groups {
        // Nothing sets the first options apart from what is over them.
        if name.is_some() || !lines.is_empty() {
            lines.push(OptionLine::Group(name.clone()));
        }
        lines.extend(options);
    }
    lines
}

/// Where a key leads in a list of options.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Step {
    Next,
    Previous,
    First,
    Last,
}

/// The keys that move through a list of options.
pub(crate) const STEPS: [(&str, Step); 4] = [
    ("down", Step::Next),
    ("up", Step::Previous),
    ("home", Step::First),
    ("end", Step::Last),
];

/// The line that `step` leads to from the one at `from`, past the names of groups and the options
/// that cannot be chosen. At an end it stays, or goes round with `round`.
pub(crate) fn step_line(
    options: &[SelectOption],
    lines: &[OptionLine],
    from: Option<usize>,
    step: Step,
    round: bool,
) -> Option<usize> {
    let can = |line: &OptionLine| match line {
        OptionLine::Group(_) => false,
        OptionLine::Option(at) => !options[*at].disabled,
        OptionLine::New(_) => true,
    };
    let can: Vec<usize> = (0..lines.len()).filter(|&at| can(&lines[at])).collect();
    let last = can.len().checked_sub(1)?;
    let at = from.and_then(|from| can.iter().position(|&line| line == from));
    let to = match (step, at) {
        (Step::First, _) | (Step::Next, None) => 0,
        (Step::Last, _) | (Step::Previous, None) => last,
        (Step::Next, Some(at)) if at < last => at + 1,
        (Step::Previous, Some(at)) if at > 0 => at - 1,
        (Step::Next, Some(_)) => {
            if round {
                0
            } else {
                last
            }
        }
        (Step::Previous, Some(_)) => {
            if round {
                last
            } else {
                0
            }
        }
    };
    Some(can[to])
}

/// The line a list opens at for `line` to be its first in view: that one, or the name of the group
/// it is the first of.
pub(crate) const fn opening_line(lines: &[OptionLine], line: usize) -> usize {
    match line.checked_sub(1) {
        Some(over) if matches!(lines[over], OptionLine::Group(_)) => over,
        _ => line,
    }
}

/// The height of the line at `at` where an option is as high as `option` says, and the offer to
/// create one as high as for none.
fn line_height(at: usize, line: &OptionLine, option: impl Fn(Option<usize>) -> f32) -> f32 {
    let t = theme();
    let apart = if at == 0 { 0.0 } else { t.space.s1 };
    match line {
        OptionLine::Group(None) => apart,
        OptionLine::Group(Some(_)) => {
            apart + t.typography.footnote.line_height_px() + 2.0 * t.space.s1
        }
        OptionLine::Option(index) => option(Some(*index)),
        OptionLine::New(_) => option(None),
    }
}

/// The height of a popup of `lines`, up to a height past which they scroll.
pub(crate) fn popup_height(options: &[SelectOption], lines: &[OptionLine]) -> f32 {
    let height = |index: Option<usize>| option_height(index.map(|index| &options[index]));
    let lines = lines.iter().enumerate();
    let all: f32 = lines.map(|(at, line)| line_height(at, line, height)).sum();
    all.min(240.0).max(sizes().control_sm)
}

/// The height of a sheet's list of `lines`.
pub(crate) fn sheet_height(lines: &[OptionLine]) -> f32 {
    let row = sizes().list_row;
    let lines = lines.iter().enumerate();
    capped_height(lines.map(|(at, line)| line_height(at, line, |_| row)).sum())
}

/// The name over the options of a group, `side` from the edge, as its rows are.
pub(crate) fn group_line(at: usize, name: Option<&SharedString>, side: f32) -> AnyElement {
    let t = theme();
    let line = OptionLine::Group(name.cloned());
    let row = view()
        .w_full()
        .h(px(line_height(at, &line, |_| 0.0)))
        .justify_end();
    let Some(name) = name else {
        return row.accessibility_elements_hidden(true).into_element();
    };
    row.px(px(side))
        .pb(px(t.space.s1))
        .child(
            text(name.clone())
                .role(AccessibilityRole::Header)
                .truncate()
                .typography(tokens::Typography {
                    weight: t.typography.label.weight,
                    ..t.typography.footnote
                })
                .text_color(token_color(|c| c.text_secondary)),
        )
        .into_element()
}

/// The height of an option in the popup of a [`Select`] or a [`Combobox`].
fn option_height(option: Option<&SelectOption>) -> f32 {
    let help = &theme().typography.detail;
    let help = option
        .and_then(|option| option.description.as_ref())
        .map_or(0.0, |_| help.line_height_px());
    sizes().control_sm + help
}

/// A row of that popup, with a check while `chosen` holds. The keys are the field's, which keeps
/// the focus: the row is lit while they are on it, as `reached` says.
pub(crate) fn option_row(
    option: &SelectOption,
    chosen: impl Fn() -> bool + 'static,
    reached: impl Fn() -> bool + 'static,
    on_press: impl Fn() + 'static,
) -> nsh_base::ButtonElement {
    let t = theme();
    let disabled = option.disabled;
    let color = move |enabled: AdaptiveColor| {
        if disabled {
            token_color(|c| c.menu_text_disabled)
        } else {
            enabled
        }
    };
    let mut words = view().flex_col().flex_1().child(
        text(option.label.clone())
            .typography(t.typography.body)
            .text_color(color(token_color(|c| c.text_primary))),
    );
    if let Some(description) = option.description.clone() {
        words = words.child(
            text(description)
                .typography(t.typography.detail)
                .text_color(color(token_color(|c| c.text_secondary))),
        );
    }
    let chosen = Rc::new(chosen);
    let checked = Rc::clone(&chosen);
    nsh_base::button()
        .disabled(disabled)
        .role(Some(AccessibilityRole::Option))
        .focusable(false)
        .selected(move || chosen())
        .flex_row()
        .items_center()
        .justify_between()
        .w_full()
        .h(px(option_height(Some(option))))
        .px(px(t.space.s3))
        .hover(|st| st.bg(token_color(|c| c.control_hover)))
        .style_when(reached, |st| st.bg(token_color(|c| c.control_hover)))
        .on_press(move |(): &()| {
            if !disabled {
                on_press();
            }
        })
        .child(words)
        .child(when(
            move || checked(),
            || {
                icon(tokens::Icon::Check)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.accent_default))
                    .into_element()
            },
        ))
}

/// How long what was typed is kept before a search starts again.
const TYPING_PAUSE: Duration = Duration::from_millis(500);

/// What a person types to jump to an option: the characters that came one soon after another.
#[derive(Default)]
pub(crate) struct Typed {
    text: String,
    at: Option<Instant>,
}

impl Typed {
    /// The option that `key`, typed at `at`, leads to from `current`: the next one
    /// that starts with it, or with what was typed just before it as well, the first that starts
    /// with all of it.
    pub(crate) fn jump(
        &mut self,
        key: &str,
        at: Instant,
        labels: &[String],
        current: Option<usize>,
    ) -> Option<usize> {
        let typed = fold_search(key);
        if typed.trim().is_empty() {
            return None;
        }
        if self
            .at
            .is_none_or(|last| at.duration_since(last) > TYPING_PAUSE)
        {
            self.text.clear();
        }
        self.at = Some(at);
        self.text.push_str(&typed);
        let find = |text: &str, from: usize| {
            (0..labels.len())
                .map(|step| (from + step) % labels.len())
                .find(|&at| labels[at].starts_with(text))
        };
        let after = current.map_or(0, |at| at + 1);
        if self.text == typed {
            return find(&typed, after);
        }
        find(&self.text, 0).or_else(|| {
            self.text = typed;
            find(&self.text, after)
        })
    }
}

/// What takes the choice of a field away.
#[derive(Clone)]
pub(crate) struct Clear {
    name: SharedString,
    /// Whether there is a choice to take away.
    shown: Rc<dyn Fn() -> bool>,
    run: Rc<dyn Fn()>,
    over_icon: bool,
}

impl Clear {
    pub(crate) fn new(
        label: Option<&SharedString>,
        shown: impl Fn() -> bool + 'static,
        run: impl Fn() + 'static,
    ) -> Self {
        let clear = labels().clear;
        Self {
            name: label.map_or_else(
                || clear.clone(),
                |label| SharedString::from(format!("{clear} {label}")),
            ),
            shown: Rc::new(shown),
            run: Rc::new(run),
            over_icon: false,
        }
    }

    /// Takes the place of the field's icon for a finger, where it is as large as the field is high:
    /// for a field that shares its row with another.
    pub(crate) const fn over_icon(mut self) -> Self {
        self.over_icon = true;
        self
    }

    /// Its button, while there is a choice. `field` takes the focus, which goes with the button.
    pub(crate) fn button(self, field: ElementRef) -> AnyElement {
        let Self {
            name, shown, run, ..
        } = self;
        when(
            move || shown(),
            move || {
                let run = run.clone();
                nsh_base::button()
                    .accessibility_label(Some(name.clone()))
                    .size(px(sizes().target_min))
                    .items_center()
                    .justify_center()
                    .rounded_full()
                    .on_press(move |(): &()| {
                        run();
                        if input() == Input::Pointer {
                            field.focus();
                        }
                    })
                    .child(
                        icon(tokens::Icon::CircleX)
                            .icon_size(IconSize::Sm)
                            .text_color(token_color(|c| c.field_placeholder)),
                    )
                    .into_element()
            },
        )
        .into_element()
    }
}

/// The field of a component that opens something to choose from: a button that shows the choice.
pub(crate) struct ChoiceField {
    pub said: Said,
    /// The control's own unless set.
    pub height: Option<f32>,
    pub disabled: bool,
    pub icon: tokens::Icon,
    pub open: Signal<bool>,
    pub clear: Option<Clear>,
    /// The button.
    pub field: ElementRef,
}

impl ChoiceField {
    pub(crate) fn build(
        self,
        shown: impl Fn() -> SharedString + Clone + 'static,
        on_press: impl Fn() + 'static,
    ) -> AnyElement {
        let t = theme();
        let s = sizes();
        let Self {
            said,
            disabled,
            open,
            field,
            ..
        } = self;
        let invalid = said.invalid;
        let clear = self.clear.filter(|_| !disabled);
        let over_icon =
            input() == Input::Touch && clear.as_ref().is_some_and(|clear| clear.over_icon);
        // From the end of the field to the middle of its icon.
        let middle = t.space.s3 + s.icon_sm / 2.0;
        // The control is over the button and not in it, where neither the keyboard nor a screen
        // reader would find it, so the button keeps room for it.
        let room = clear.clone().map(|Clear { shown, .. }| {
            let room = if over_icon {
                s.target_min.midpoint(s.icon_sm) - t.space.s1
            } else {
                s.target_min
            };
            when(move || shown(), move || view().w(px(room)).into_element())
        });
        let glyph = {
            let shown = clear.clone().filter(|_| over_icon).map(|clear| clear.shown);
            when(
                move || shown.as_ref().is_none_or(|shown| !shown()),
                move || {
                    icon(self.icon)
                        .icon_size(IconSize::Sm)
                        .text_color(token_color(|c| c.text_secondary))
                        .into_element()
                },
            )
        };
        let button = said
            .on_button(nsh_base::button(), shown.clone())
            .element_ref(&field)
            .disabled(disabled)
            .expanded(move || Some(open.get()))
            .has_popup(true)
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .w_full()
            .h(px(self.height.unwrap_or(s.control_md)))
            .px(px(t.space.s3))
            .rounded(px(t.radius.md))
            .bg(if disabled {
                token_color(|c| c.background_disabled)
            } else {
                token_color(|c| c.field_background)
            })
            .border_1()
            .border_color(if invalid {
                token_color(|c| c.status_danger)
            } else {
                token_color(|c| c.field_border)
            })
            .on_press(move |(): &()| {
                if !disabled {
                    on_press();
                }
            })
            .child(
                text(shown)
                    .flex_1()
                    .truncate()
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .children(room)
            .child(glyph);
        let Some(clear) = clear else {
            return button.into_element();
        };
        view()
            .w_full()
            .child(button)
            .child(
                view()
                    .absolute()
                    .top_0()
                    .bottom_0()
                    .end(px(if over_icon {
                        middle - s.target_min / 2.0
                    } else {
                        t.space.s3 + s.icon_sm + t.space.s1
                    }))
                    .justify_center()
                    .pointer_events(PointerEvents::BoxNone)
                    .child(clear.button(field)),
            )
            .into_element()
    }
}
