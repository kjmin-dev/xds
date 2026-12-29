//! The combobox: a field that finds an option of a long list by part of its name.

use std::cell::Cell;
use std::cell::RefCell;
use std::collections::HashMap;
use std::collections::HashSet;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::input::{
    Backspace, Enter, Escape, Input, InputEvent, InputState, MoveDown, MoveUp,
};
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, AppContext as _, Bounds, Context, ElementId, Entity, EntityInputHandler as _,
    Focusable as _, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _, Pixels,
    Point, Refineable as _, RenderOnce, Role, ScrollHandle, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription, Window, accesskit,
    anchored, deferred, div, px,
};

use crate::a11y::NodeFlags;
use crate::a11y::a11y_disabled;
use crate::a11y::a11y_flags;
use crate::a11y::a11y_live;
use crate::base::ext::*;
use crate::choices::ClearHandler;
use crate::choices::ListLine;
use crate::choices::ListLines;
use crate::choices::clear_control;
use crate::choices::clear_name;
use crate::choices::group_line;
use crate::choices::sort_by_group;
use crate::choices::step_options;
use crate::components::ControlSize;
use crate::components::TextField;
use crate::components::field_frame;
use crate::components::field_label;
use crate::components::field_note;
use crate::components::field_outline;
use crate::components::shadow;
use crate::controls::IconSize;
use crate::controls::Step;
use crate::controls::ValueHandler;
use crate::controls::composes;
use crate::controls::icon;
use crate::controls::removable_tag;
use crate::direction::DirectionalExt as _;
use crate::direction::direction;
use crate::labels::labels;
use crate::overlays::SelectOption;
use crate::theme::TypographyExt as _;
use crate::theme::color;
use crate::theme::palette;
use crate::theme::theme;
use crate::virtual_rows::VIRTUAL_ROWS_FROM;
use crate::virtual_rows::VirtualList;
use crate::virtual_rows::VirtualRows;
use unicode_normalization::UnicodeNormalization as _;

/// The value of the option that creates one. No option of an app has it. It is after the others,
/// where the list only shows it when it may be chosen.
const CREATE_VALUE: &str = "acme:create";

fn creates(option: &SelectOption) -> bool {
    option.option_value() == CREATE_VALUE
}

type ValuesHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

/// How many rows the list shows before it scrolls, as a select's does.
const ROWS: f32 = 8.0;

/// Text as a combobox compares it: in lower case, without accents and with runs of white space
/// as one, so that "sao paulo" finds "São Paulo", "pho" finds "Phở", and "αθηνα" finds "Αθήνα".
/// Uses Unicode NFD decomposition to strip combining diacritics, plus folding for Latin letters
/// that do not decompose in NFD (such as `đ`, `ł`, `ø`).
pub fn fold_text(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    for ch in text.nfd() {
        if is_combining_diacritic(ch) {
            continue;
        }
        plain.push(fold_non_decomposing(ch));
    }
    plain
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

const fn is_combining_diacritic(c: char) -> bool {
    matches!(
        c as u32,
        0x0300..=0x036F | 0x1AB0..=0x1AFF | 0x1DC0..=0x1DFF | 0x20D0..=0x20FF | 0xFE20..=0xFE2F
    )
}

const fn fold_non_decomposing(c: char) -> char {
    match c {
        'Đ' | 'đ' => 'd',
        'Ħ' | 'ħ' => 'h',
        'ı' => 'i',
        'Ł' | 'ł' => 'l',
        'Ø' | 'ø' => 'o',
        'Ŧ' | 'ŧ' => 't',
        other => other,
    }
}

/// The places in `options` of those whose label holds `query`, in their own order, those whose
/// label starts with it first. With nothing typed, every option. The same as the web's
/// (`matchOptions`).
#[cfg(test)]
pub(crate) fn match_options(options: &[SelectOption], query: &str) -> Vec<usize> {
    let folded: Vec<String> = options
        .iter()
        .map(|option| fold_text(option.option_label()))
        .collect();
    match_folded(&folded, &fold_text(query))
}

/// [`match_options`] among labels folded already, for a query folded too.
fn match_folded(folded: &[String], wanted: &str) -> Vec<usize> {
    if wanted.is_empty() {
        return (0..folded.len()).collect();
    }
    let (starting, holding): (Vec<_>, Vec<_>) = folded
        .iter()
        .enumerate()
        .filter(|(_, label)| label.contains(wanted))
        .partition(|(_, label)| label.starts_with(wanted));
    starting
        .into_iter()
        .chain(holding)
        .map(|(index, _)| index)
        .collect()
}

/// The options as a combobox searches them, kept from frame to frame: their labels folded once,
/// and the rows of the last search. Folding every label is most of what a search costs (3 ms
/// for ten thousand options), and the same search is asked for by the frame and by each key
/// before it.
#[derive(Default)]
struct Matches {
    /// The labels that were folded: other labels are other options.
    labels: Vec<SharedString>,
    folded: Vec<String>,
    /// What was last searched for, folded, and the rows it found.
    query: Option<String>,
    rows: Rc<[usize]>,
}

impl Matches {
    fn of(&mut self, options: &[SelectOption], query: &str) -> Rc<[usize]> {
        let same = self.labels.len() == options.len()
            && self
                .labels
                .iter()
                .zip(options)
                .all(|(label, option)| label == option.option_label());
        if !same {
            self.labels = options
                .iter()
                .map(|option| option.option_label().clone())
                .collect();
            self.folded = self.labels.iter().map(|label| fold_text(label)).collect();
            self.query = None;
        }
        let wanted = fold_text(query);
        if self.query.as_deref() != Some(wanted.as_str()) {
            self.rows = match_folded(&self.folded, &wanted).into();
            self.query = Some(wanted);
        }
        self.rows.clone()
    }
}

/// The options behind the chosen `values`. With `filter` they are among `options`, in their
/// order. Without it the app lists only what answers a search, so they are in the order they were
/// chosen, and one that is no longer listed is as `known` has it, from when it was; one that never
/// was is named by its value. The same as the web's `comboboxKnownOptions`.
fn chosen_options(
    options: &[SelectOption],
    values: &[SharedString],
    known: &mut HashMap<SharedString, SelectOption>,
    filter: bool,
) -> Vec<SelectOption> {
    if filter {
        let chosen: HashSet<&SharedString> = values.iter().collect();
        return options
            .iter()
            .filter(|option| chosen.contains(option.option_value()))
            .cloned()
            .collect();
    }
    values
        .iter()
        .map(|value| {
            let listed = options.iter().find(|option| option.option_value() == value);
            if let Some(option) = listed {
                known.insert(value.clone(), option.clone());
            }
            listed
                .or_else(|| known.get(value))
                .cloned()
                .unwrap_or_else(|| SelectOption::new(value.clone(), value.clone()))
        })
        .collect()
}

/// Toggles `value` inside `values`, returning the updated selection in `options` order, or
/// without `filter` in the order they were chosen: the app may not list them all.
fn toggle_value(
    options: &[SelectOption],
    values: &[SharedString],
    value: &SharedString,
    filter: bool,
) -> Vec<SharedString> {
    let had = values.contains(value);
    if !filter {
        return values
            .iter()
            .filter(|chosen| *chosen != value)
            .chain((!had).then_some(value))
            .cloned()
            .collect();
    }
    let mut chosen: HashSet<&SharedString> = values.iter().collect();
    if had {
        chosen.remove(value);
    } else {
        chosen.insert(value);
    }
    options
        .iter()
        .filter(|option| chosen.contains(option.option_value()))
        .map(|option| option.option_value().clone())
        .collect()
}

/// What a combobox keeps from frame to frame: its input, and what the person is doing with it.
struct ComboState {
    input: Entity<InputState>,
    /// The person has typed since the field last showed the chosen label: the list is narrowed.
    typing: bool,
    open: bool,
    /// The option the arrow keys reached, by its value: its place changes with what is listed.
    highlighted: Option<SharedString>,
    /// The chosen option's label, which the field goes back to.
    chosen: SharedString,
    /// Where the field was last drawn, which the list is placed under and as wide as.
    field: Rc<Cell<Bounds<Pixels>>>,
    scroll: ScrollHandle,
    matches: RefCell<Matches>,
    /// Where the rows of a long list are, which draws only those in view (`virtual_rows`).
    rows: VirtualList,
    /// Whether the list searches by itself.
    filter: bool,
    /// What the options chosen from an earlier answer of the app's search were.
    known: HashMap<SharedString, SelectOption>,
    on_query_change: Option<ValueHandler>,
    /// What the app was last told is typed.
    told: SharedString,
    /// Whether an option can be created now.
    creates: bool,
    /// The labels of the chosen options, some of which the app may not list.
    chosen_labels: Vec<SharedString>,
    _subscription: Subscription,
}

impl ComboState {
    /// The places of the options the list shows, group by group, and the row among them that Enter
    /// chooses: the one the arrow keys reached, or the first that can be chosen while the person
    /// types. Read when a key is
    /// pressed, since a key can come before the frame that shows what the last one did.
    fn rows(&self, options: &[SelectOption], cx: &App) -> (Rc<[usize]>, Option<usize>) {
        let query = self.input.read(cx).value();
        let searches = self.typing && self.filter;
        let app_options = match options.split_last() {
            Some((last, others)) if creates(last) => others,
            _ => options,
        };
        let mut matches = self.matches.borrow_mut();
        let mut shown = matches.of(app_options, if searches { &query } else { "" });
        if options.iter().any(|option| option.option_group().is_some()) {
            let mut listed = shown.to_vec();
            sort_by_group(&mut listed, |&index| options[index].option_group().cloned());
            shown = listed.into();
        }
        if self.typing && self.creates {
            let wanted = fold_text(&query);
            let has = |label: &SharedString| fold_text(label) == wanted;
            if !wanted.is_empty()
                && !matches.folded.contains(&wanted)
                && !self.chosen_labels.iter().any(has)
            {
                shown = shown.iter().copied().chain([app_options.len()]).collect();
            }
        }
        let reached = self.highlighted.as_ref().and_then(|value| {
            shown.iter().position(|&index| {
                let option = &options[index];
                option.option_value() == value && !option.option_disabled()
            })
        });
        let active = reached.or_else(|| {
            self.typing
                .then(|| step_options(options, &shown, None, Step::First))
                .flatten()
        });
        (shown, active)
    }

    /// Opens the list, or moves the highlight of an open one and scrolls to it.
    fn step(&mut self, options: &[SelectOption], step: Step, cx: &mut Context<Self>) {
        cx.notify();
        if !self.open {
            self.open = true;
            return;
        }
        let (shown, active) = self.rows(options, cx);
        let Some(row) = step_options(options, &shown, active, step) else {
            return;
        };
        self.highlighted = Some(options[shown[row]].option_value().clone());
        let line = ListLines::new(shown.iter().map(|&index| options[index].option_group()));
        let line = line.line_of(row);
        if shown.len() >= VIRTUAL_ROWS_FROM {
            let t = theme(cx);
            self.rows
                .reveal(line, &self.scroll, px(t.space.s1 + t.border.width_thin));
        } else {
            self.scroll.scroll_to_item(line);
        }
    }

    /// The name of the option that can be created: what is typed, without the spaces around it.
    fn new_name(&self, cx: &App) -> SharedString {
        SharedString::from(self.input.read(cx).value().trim().to_owned())
    }

    /// Tells the app what is typed, once each time it changes: nothing, once the list closed or
    /// an option was chosen. After what is going on has ended, so that the app may read and
    /// change anything, also when this is called while the field is drawn.
    fn tell(&mut self, window: &Window, cx: &mut Context<Self>) {
        let query = if self.typing {
            self.input.read(cx).value()
        } else {
            SharedString::default()
        };
        if query == self.told {
            return;
        }
        self.told = query.clone();
        if let Some(handler) = self.on_query_change.clone() {
            window.defer(cx, move |window, cx| handler(&query, window, cx));
        }
    }

    /// Empties the field, whether the list is open or not.
    fn empty(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        self.typing = false;
        self.highlighted = None;
        self.input
            .update(cx, |input, cx| input.set_value("", window, cx));
        self.tell(window, cx);
        cx.notify();
    }

    fn restore(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        self.typing = false;
        self.open = false;
        self.highlighted = None;
        let chosen = self.chosen.clone();
        self.input
            .update(cx, |input, cx| input.set_value(chosen, window, cx));
        self.tell(window, cx);
        cx.notify();
    }
}

/// A field for choosing one option, or with [`Combobox::multiple`] any number of options shown as
/// removable tags, from a long list by typing part of its name. As the person types, the options
/// whose label holds what was typed open under the field, those that start with it first, and the
/// first is highlighted, so Enter chooses it; the arrow keys move the highlight while the focus
/// stays in the field. Choosing an option calls `on_change` (or toggles it via `on_values_change`
/// in multiple mode, clearing the search query and keeping the list open). Escape closes the list,
/// and leaving the field puts back the chosen option's label (or clears the search query in
/// multiple mode): only an option can be chosen. When nothing matches, the list says so, with
/// `no_matches` from the registered labels unless given `.empty_label`.
///
/// Options with the same [`group`](SelectOption::group) are listed together under its name, among
/// those that match, and a [`disabled`](SelectOption::disabled) one is shown and passed over.
///
/// An app that searches by itself, such as on a server, turns [`filter`](Self::filter) off, gives
/// the options that answer what [`on_query_change`](Self::on_query_change) told it, and says with
/// [`loading`](Self::loading) that an answer is on its way.
///
/// With [`on_create`](Self::on_create), a row after the matches offers to create an option named
/// as what is typed, while no option has that name.
///
/// The combobox keeps its own input state, keyed by its id.
#[derive(IntoElement)]
pub struct Combobox {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    options: Vec<SelectOption>,
    value: Option<SharedString>,
    values: Vec<SharedString>,
    multiple: bool,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    empty_label: Option<SharedString>,
    disabled: bool,
    on_change: Option<ValueHandler>,
    on_values_change: Option<ValuesHandler>,
    clearable: bool,
    on_clear: Option<ClearHandler>,
    filter: bool,
    loading: bool,
    on_query_change: Option<ValueHandler>,
    on_create: Option<ValueHandler>,
}

impl Combobox {
    /// The label is drawn above the field and names it for assistive technology.
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = SelectOption>,
    ) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            label: label.into(),
            options: options.into_iter().collect(),
            value: None,
            values: Vec::new(),
            multiple: false,
            placeholder: None,
            description: None,
            error: None,
            empty_label: None,
            disabled: false,
            on_change: None,
            on_values_change: None,
            clearable: false,
            on_clear: None,
            filter: true,
            loading: false,
            on_query_change: None,
            on_create: None,
        }
    }

    /// Lets the person choose any number of options shown as removable tags, reported by
    /// [`on_values_change`](Self::on_values_change) in the options' order.
    pub fn multiple(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = SelectOption>,
    ) -> Self {
        let mut combo = Self::new(id, label, options);
        combo.multiple = true;
        combo
    }

    /// The value of the chosen option. Nothing is chosen unless this is set.
    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    /// The values of the chosen options of a combobox created with [`Combobox::multiple`].
    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self
    }

    /// Shown in the field while it is empty.
    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// Replaces the description while there is one.
    pub fn error(mut self, error: Option<impl Into<SharedString>>) -> Self {
        self.error = error.map(Into::into);
        self
    }

    /// Said in the list when no option matches, in place of `no_matches` from the labels.
    pub fn empty_label(mut self, label: impl Into<SharedString>) -> Self {
        self.empty_label = Some(label.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Called with the value of the option that was chosen. The combobox does not choose by
    /// itself: the handler decides. Takes a reference, like the handlers of GPUI Component, so
    /// `cx.listener` fits.
    pub fn on_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    /// Called with the chosen option values, in the options' order, whenever an option is toggled
    /// or a tag is removed on a combobox created with [`Combobox::multiple`].
    pub fn on_values_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the choice away, while there is one. It calls
    /// [`on_clear`](Self::on_clear).
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    /// Called when the person takes the choice away with the control of `.clearable(true)`,
    /// after `on_values_change` with no values in a combobox of several. The handler decides, so
    /// it is the one that stops giving a value. Takes a reference, so `cx.listener` fits.
    pub fn on_clear(mut self, handler: impl Fn(&(), &mut Window, &mut App) + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }

    /// `false` lists the options as they are given, whatever is typed, for an app that searches
    /// by itself. An option chosen from an earlier answer then keeps its label in the field, and
    /// its place among the values, which are in the order they were chosen.
    pub const fn filter(mut self, filter: bool) -> Self {
        self.filter = filter;
        self
    }

    /// While the app gets the options: an empty list says so, with `state_loading` from the
    /// labels, in place of saying that nothing matches. Options already listed stay.
    pub const fn loading(mut self, loading: bool) -> Self {
        self.loading = loading;
        self
    }

    /// Called with what is typed, once each time it changes, and with nothing once the list has
    /// closed. Takes a reference, so `cx.listener` fits.
    pub fn on_query_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_query_change = Some(Rc::new(handler));
        self
    }

    /// Called with what was typed when the person chooses to create an option of it. The app adds
    /// the option and chooses it. Not offered while [`loading`](Self::loading). Takes a
    /// reference, so `cx.listener` fits.
    pub fn on_create(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_create = Some(Rc::new(handler));
        self
    }
}

impl Styled for Combobox {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Combobox {
    #[expect(
        clippy::too_many_lines,
        reason = "the field, its keys and its list share the state read at the top"
    )]
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let current_labels = labels(cx);
        let multiple = self.multiple;
        let filter = self.filter;
        let placeholder = self.placeholder.clone().unwrap_or_default();
        let state = window.use_keyed_state((self.id.clone(), "combobox"), cx, |window, cx| {
            let input = cx.new(|cx| InputState::new(window, cx).placeholder(placeholder));
            let subscription = cx.subscribe_in(
                &input,
                window,
                |state: &mut ComboState, input, event: &InputEvent, window, cx| match event {
                    InputEvent::Change => {
                        state.typing = !input.read(cx).value().is_empty();
                        state.open = true;
                        state.highlighted = None;
                        // The first match, which Enter chooses, in view.
                        state.scroll.set_offset(Point::default());
                        state.tell(window, cx);
                        cx.notify();
                    }
                    InputEvent::Blur => state.restore(window, cx),
                    InputEvent::PressEnter { .. } | InputEvent::Focus => {}
                },
            );
            ComboState {
                input,
                typing: false,
                open: false,
                highlighted: None,
                chosen: SharedString::default(),
                field: Rc::new(Cell::new(Bounds::default())),
                scroll: ScrollHandle::new(),
                matches: RefCell::default(),
                rows: VirtualList::default(),
                filter,
                known: HashMap::new(),
                on_query_change: None,
                told: SharedString::default(),
                creates: false,
                chosen_labels: Vec::new(),
                _subscription: subscription,
            }
        });
        let values = if multiple {
            &self.values[..]
        } else {
            self.value.as_slice()
        };
        let chosen_options = state.update(cx, |state, _| {
            state.filter = filter;
            state.on_query_change = self.on_query_change;
            // Not while the options are on their way: the one that is typed may be among them.
            state.creates = self.on_create.is_some() && !self.loading;
            let chosen = chosen_options(&self.options, values, &mut state.known, filter);
            state.chosen_labels = chosen
                .iter()
                .map(|option| option.option_label().clone())
                .collect();
            chosen
        });
        let chosen: SharedString = chosen_options
            .first()
            .filter(|_| !multiple)
            .map_or_default(|option| option.option_label().clone());
        let selected_values: Rc<Vec<SharedString>> = Rc::new(
            chosen_options
                .iter()
                .map(|option| option.option_value().clone())
                .collect(),
        );
        // A choice made elsewhere shows in the field unless the person is typing.
        let (open, input, field) = state.update(cx, |state, cx| {
            if state.chosen != chosen {
                state.chosen = chosen.clone();
                if !state.typing {
                    let chosen = chosen.clone();
                    state
                        .input
                        .update(cx, |input, cx| input.set_value(chosen, window, cx));
                }
            }
            if self.disabled && state.open {
                state.restore(window, cx);
            }
            (state.open, state.input.clone(), state.field.clone())
        });
        let mut options = self.options;
        if self.on_create.is_some() {
            options.push(SelectOption::new(CREATE_VALUE, SharedString::default()));
        }
        let options = Rc::new(options);
        let (shown, active) = state.update(cx, |state, cx| {
            let (shown, active) = state.rows(&options, cx);
            let reached = active.map(|row| options[shown[row]].option_value());
            // Another answer of the app's search may not list the option the keys had reached:
            // they start again from the first, in view.
            if state.highlighted.is_some() && state.highlighted.as_ref() != reached {
                state.highlighted = None;
                state.scroll.set_offset(Point::default());
            }
            (shown, active)
        });
        let on_change = self.on_change.clone();
        let on_values_change = self.on_values_change.clone();
        let choose = {
            let (state, options, selected_values, on_change, on_values_change, on_create) = (
                state.clone(),
                options.clone(),
                selected_values.clone(),
                on_change,
                on_values_change.clone(),
                self.on_create,
            );
            Rc::new(move |row: usize, window: &mut Window, cx: &mut App| {
                let (shown, _) = state.read(cx).rows(&options, cx);
                let Some(option) = shown.get(row).and_then(|index| options.get(*index)) else {
                    return;
                };
                if option.option_disabled() {
                    return;
                }
                if creates(option) {
                    let name = state.read(cx).new_name(cx);
                    if let Some(on_create) = &on_create {
                        on_create(&name, window, cx);
                    }
                    state.update(cx, |state, cx| {
                        if multiple {
                            state.empty(window, cx);
                        } else {
                            state.restore(window, cx);
                        }
                    });
                    return;
                }
                state.update(cx, |state, _| {
                    let value = option.option_value().clone();
                    state.known.insert(value, option.clone());
                });
                if multiple {
                    let value = option.option_value();
                    let next = toggle_value(&options, &selected_values, value, filter);
                    if let Some(on_values_change) = &on_values_change {
                        on_values_change(&next, window, cx);
                    }
                    state.update(cx, |state, cx| {
                        state.open = true;
                        state.empty(window, cx);
                    });
                } else {
                    if let Some(on_change) = &on_change {
                        on_change(option.option_value(), window, cx);
                    }
                    let label = option.option_label().clone();
                    state.update(cx, |state, cx| {
                        state.chosen = label;
                        state.restore(window, cx);
                    });
                }
            })
        };

        let has_choice = !selected_values.is_empty() || (!multiple && self.value.is_some());
        let clear = (self.clearable && !self.disabled && has_choice).then(|| {
            let (state, on_clear) = (state.clone(), self.on_clear);
            let on_values_change = self.on_values_change;
            let empty = move |window: &mut Window, cx: &mut App| {
                state.update(cx, |state, cx| {
                    // An app that keeps the choice has its label put back by the next frame.
                    state.chosen = SharedString::default();
                    state.empty(window, cx);
                    state.input.update(cx, |input, cx| input.focus(window, cx));
                });
                if multiple && let Some(on_values_change) = &on_values_change {
                    on_values_change(&[], window, cx);
                }
                if let Some(on_clear) = &on_clear {
                    on_clear(&(), window, cx);
                }
            };
            clear_control(
                (self.id.clone(), "clear").into(),
                clear_name(&self.label, cx),
                empty,
                window,
                cx,
            )
        });
        let field_end = div()
            .flex()
            .flex_none()
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s1))
            .children(clear)
            .child(
                icon(tokens::Icon::ChevronsUpDown)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.field_placeholder)),
            );

        let list = (open && !self.disabled).then(|| {
            let empty_label = if self.loading {
                current_labels.state_loading.clone()
            } else {
                self.empty_label
                    .unwrap_or_else(|| current_labels.no_matches.clone())
            };
            let chosen_value = self.value.clone();
            let scroll = state.read(cx).scroll.clone();
            let surface = div()
                .id((self.id.clone(), "list"))
                .role(Role::ListBox)
                .aria_label(self.label.clone())
                .flex()
                .flex_col()
                .w(field.get().size.width)
                .max_h(px(
                    t.pointer.list_row_compact * ROWS + (t.space.s1 + t.border.width_thin) * 2.0
                ))
                .overflow_y_scroll()
                .track_scroll(&scroll)
                .p(px(t.space.s1))
                .rounded(px(t.radius.md))
                .border(px(t.border.width_thin))
                .border_color(color(c.menu_border))
                .bg(color(c.menu_background))
                .shadow(shadow(t.shadow.raised))
                .text_start_in(dir)
                // A press anywhere but on the list or the field closes it and puts the chosen
                // label back (or clears the search query in multiple mode).
                .on_mouse_down_out({
                    let (state, field) = (state.clone(), field.clone());
                    move |event, window, cx| {
                        if !field.get().contains(&event.position) {
                            state.update(cx, |state, cx| state.restore(window, cx));
                        }
                    }
                })
                .when(shown.is_empty(), |surface| {
                    surface.child(a11y_live(
                        div()
                            .id((self.id.clone(), "empty"))
                            .role(Role::Status)
                            .aria_label(empty_label.clone())
                            .aria_value(empty_label.clone())
                            .px(px(t.space.s2))
                            .py(px(t.space.s2))
                            .typography(t.typography.detail)
                            .text_color(color(c.text_secondary))
                            .child(empty_label),
                        accesskit::Live::Polite,
                    ))
                });
            let count = shown.len();
            let long = count >= VIRTUAL_ROWS_FROM;
            let lines = ListLines::new(shown.iter().map(|&index| options[index].option_group()));
            let draw = {
                let lines = lines.clone();
                let (id, options, shown) = (self.id.clone(), options.clone(), shown.clone());
                let (selected_values, choose) = (selected_values.clone(), choose.clone());
                let new_label: SharedString = current_labels
                    .create_option
                    .replace("{name}", &state.read(cx).new_name(cx))
                    .into();
                move |line: usize| {
                    let row = match lines.get(line) {
                        ListLine::Option(row) => *row,
                        ListLine::Group(name) => {
                            return group_line(&id, line, name.as_ref(), t, c, dir);
                        }
                    };
                    let option = &options[shown[row]];
                    let label = if creates(option) {
                        new_label.clone()
                    } else {
                        option.option_label().clone()
                    };
                    let disabled = option.option_disabled();
                    let selected = if multiple {
                        selected_values.contains(option.option_value())
                    } else {
                        chosen_value.as_ref() == Some(option.option_value())
                    };
                    let highlighted = active == Some(row);
                    let choose = choose.clone();
                    let row = div()
                        .id((id.clone(), format!("option-{}", option.option_value())))
                        .role(Role::ListBoxOption)
                        .aria_label(label.clone())
                        // A row that is not drawn cannot be counted: each says its place.
                        .when(long, |option| {
                            option.aria_position_in_set(row + 1).aria_size_of_set(count)
                        })
                        .when_some(option.option_description().cloned(), |row, description| {
                            row.aria_description(description)
                        })
                        .aria_selected(selected)
                        .flex()
                        // The check mark is at the row's end, on its left right to left.
                        .flex_row_in(dir)
                        .flex_none()
                        .items_center()
                        .gap(px(t.space.s2))
                        .min_h(px(t.pointer.list_row_compact))
                        .px(px(t.space.s2))
                        .py(px(t.space.s1))
                        .rounded(px(t.radius.sm))
                        .typography(t.typography.detail)
                        .text_color(color(if disabled {
                            c.menu_text_disabled
                        } else {
                            c.menu_text
                        }))
                        // The focus stays in the field, where the person types.
                        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                        .when(!disabled, |option| {
                            option
                                .cursor_pointer()
                                .when(highlighted, |row| {
                                    row.bg(color(c.menu_item_background_hover))
                                })
                                .hover(|row| row.bg(color(c.menu_item_background_hover)))
                                .active(|row| row.bg(color(c.menu_item_background_pressed)))
                                .on_click(move |_, window, cx| choose(row, window, cx))
                        })
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .flex_1()
                                .min_w_0()
                                .child(div().truncate().child(label))
                                .when_some(
                                    option.option_description().cloned(),
                                    |words, description| {
                                        words.child(
                                            div()
                                                .truncate()
                                                .typography(t.typography.footnote)
                                                .text_color(color(if disabled {
                                                    c.menu_text_disabled
                                                } else {
                                                    c.text_secondary
                                                }))
                                                .child(description),
                                        )
                                    },
                                ),
                        )
                        .when(selected, |row| {
                            row.child(icon(tokens::Icon::Check).icon_size(IconSize::Sm))
                        });
                    a11y_disabled(row, disabled).into_any_element()
                }
            };
            let surface = if long {
                let (kinds, shown) = (options.clone(), shown.clone());
                let estimate = px(t.pointer.list_row_compact);
                let rows = &state.read(cx).rows;
                surface.child(
                    VirtualRows::new(rows, lines.count(), estimate, move |line, _, _| draw(line))
                        // A row is one line or, with a description, two, or a group's name.
                        .kinds(move |line| {
                            let described =
                                |row: usize| kinds[shown[row]].option_description().is_some();
                            lines.kind(line, described, t)
                        }),
                )
            } else {
                surface.children((0..lines.count()).map(draw))
            };
            let surface = a11y_flags(
                surface,
                NodeFlags {
                    multiselectable: multiple,
                    busy: self.loading,
                    ..NodeFlags::default()
                },
            );
            deferred(
                anchored()
                    .snap_to_window_with_margin(px(t.space.s3))
                    // The list shows only so many rows; the scrollbar says how many more there are.
                    .child(
                        div()
                            .mt(px(t.space.s1))
                            .relative()
                            .child(surface)
                            .vertical_scrollbar(&scroll),
                    ),
            )
            .with_priority(1)
        });

        let field_element = if multiple {
            let invalid = self.error.is_some();
            let help = self.error.clone().or_else(|| self.description.clone());
            let radius = px(t.radius.md);
            let line = px(t.typography.body.line_height_px());
            let focus = input.read(cx).focus_handle(cx);
            let focused = !self.disabled && focus.is_focused(window);
            let disabled = self.disabled;
            let tags = chosen_options
                .iter()
                .map(|option| {
                    let name: SharedString = current_labels
                        .remove_item
                        .replace("{name}", option.option_label().as_ref())
                        .into();
                    let values = selected_values.clone();
                    let value = option.option_value().clone();
                    let handler = on_values_change.clone();
                    removable_tag(
                        (self.id.clone(), format!("remove-{}", option.option_value())).into(),
                        option.option_label().clone(),
                        name,
                        disabled,
                        move |window, cx| {
                            if let Some(handler) = &handler {
                                let rest: Vec<SharedString> = values
                                    .iter()
                                    .filter(|chosen| **chosen != value)
                                    .cloned()
                                    .collect();
                                handler(&rest, window, cx);
                            }
                        },
                        window,
                        cx,
                    )
                })
                .collect::<Vec<_>>();
            let input_control = Input::new(&input)
                .text_start_in(dir)
                .appearance(false)
                .aria_label(self.label.clone())
                .disabled(disabled)
                .flex_1()
                .min_w(px(t.pointer.control_lg * 2.0))
                .px(px(t.space.s1))
                .py(px(0.0))
                .typography(t.typography.body);
            let input_control = Styled::h(input_control, line);
            let input_for_focus = input;
            // GPUI Component's Input does not expose invalid or aria_description on its inner
            // editor node, so the field frame carries Role::ComboBox with those states while the
            // inner Input stays a named Role::TextInput for editing and keyboard focus.
            let frame = field_frame(invalid, disabled, focused, radius, window, cx)
                .id((self.id.clone(), "field"))
                .role(Role::ComboBox)
                .aria_label(self.label.clone())
                .aria_expanded(open && !disabled)
                .when_some(help, |frame, help| frame.aria_description(help))
                .min_h(ControlSize::Md.height(t))
                .px(px(t.space.s2))
                .py(px(t.space.s1))
                .items_center()
                .gap(px(t.space.s2))
                .when(!disabled, |frame| {
                    frame.on_mouse_down(MouseButton::Left, move |_, window, cx| {
                        if window.default_prevented() {
                            return;
                        }
                        input_for_focus.update(cx, |state, cx| state.focus(window, cx));
                        window.prevent_default();
                    })
                })
                .child(
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .flex_wrap()
                        .flex_1()
                        .min_w_0()
                        .items_center()
                        .gap(px(t.space.s1))
                        .children(tags)
                        .child(input_control),
                )
                .child(field_end);
            let frame = a11y_flags(
                frame,
                NodeFlags {
                    disabled,
                    invalid,
                    has_popup: Some(accesskit::HasPopup::Listbox),
                    ..NodeFlags::default()
                },
            );
            let note = field_note(
                (self.id.clone(), "note").into(),
                self.error,
                self.description,
                t,
                c,
            );
            div()
                .flex()
                .flex_col()
                .gap(px(t.space.s1))
                .child(field_label(self.label, disabled, t, c))
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .child(field_outline(invalid, radius, t, c, frame))
                        .children(list.map(|below| div().h_0().child(below))),
                )
                .children(note)
                .into_any_element()
        } else {
            TextField::new(self.label.clone(), &input)
                .role(Role::ComboBox)
                .when_some(self.description, TextField::description)
                .error(self.error)
                .disabled(self.disabled)
                .trailing(field_end)
                .when_some(list, TextField::below)
                .into_any_element()
        };
        let keys = div()
            .id((self.id.clone(), "keys"))
            .w_full()
            // Ahead of the input's own bindings: the arrow keys move the highlight and Escape
            // closes the list, while the focus and the caret stay in the field.
            .capture_action({
                let (state, options) = (state.clone(), options.clone());
                move |_: &MoveDown, _, cx| {
                    state.update(cx, |state, cx| state.step(&options, Step::Next, cx));
                }
            })
            .capture_action({
                let (state, options) = (state.clone(), options.clone());
                move |_: &MoveUp, _, cx| {
                    state.update(cx, |state, cx| state.step(&options, Step::Previous, cx));
                }
            })
            .capture_action({
                let state = state.clone();
                let disabled = self.disabled;
                move |_: &Escape, window, cx| {
                    let input = state.read(cx).input.clone();
                    if composes(&input, window, cx) {
                        input.update(cx, |input, cx| input.unmark_text(window, cx));
                        cx.stop_propagation();
                        return;
                    }
                    if disabled || !state.read(cx).open {
                        cx.propagate();
                        return;
                    }
                    cx.stop_propagation();
                    state.update(cx, |state, cx| {
                        // The text stays until the field loses the focus, and narrows nothing.
                        state.open = false;
                        state.typing = false;
                        state.highlighted = None;
                        state.tell(window, cx);
                        cx.notify();
                    });
                }
            })
            .capture_action({
                let (state, options, choose) = (state.clone(), options, choose.clone());
                move |_: &Enter, window, cx| {
                    let input = state.read(cx).input.clone();
                    if composes(&input, window, cx) {
                        cx.stop_propagation();
                        return;
                    }
                    let combo = state.read(cx);
                    match combo.rows(&options, cx).1 {
                        Some(row) if combo.open => choose(row, window, cx),
                        _ => cx.propagate(),
                    }
                }
            })
            .capture_action({
                let disabled = self.disabled;
                move |_: &Backspace, window, cx| {
                    if multiple
                        && !disabled
                        && state.read(cx).input.read(cx).value().is_empty()
                        && let Some((_, rest)) = selected_values.split_last()
                    {
                        if let Some(handler) = &on_values_change {
                            handler(rest, window, cx);
                        }
                    } else {
                        cx.propagate();
                    }
                }
            })
            .on_prepaint(move |bounds, _, _| field.set(bounds))
            .child(field_element);

        let mut root = div().flex().flex_col().w_full().child(keys);
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;
    use std::rc::Rc;

    use gpui_kit::{
        Context, IntoElement, ParentElement as _, Render, SharedString, Styled as _,
        TestAppContext, VisualTestContext, Window, div,
    };

    use gpui_kit::component::input::SelectAll;

    use super::{Combobox, fold_text, match_options};
    use crate::overlays::SelectOption;
    use crate::theme::init;

    fn cities() -> Vec<SelectOption> {
        ["Seoul", "São Paulo", "Busan", "Lisbon", "Osaka"]
            .map(|city| SelectOption::new(city, city))
            .into()
    }

    fn labels(query: &str) -> Vec<String> {
        let cities = cities();
        match_options(&cities, query)
            .into_iter()
            .map(|index| cities[index].label.to_string())
            .collect()
    }

    #[test]
    fn text_is_compared_without_case_accents_or_extra_spaces() {
        assert_eq!(fold_text("  São   Paulo "), "sao paulo");
        assert_eq!(fold_text("Phở"), "pho");
        assert_eq!(fold_text("Đà Nẵng"), "da nang");
        assert_eq!(fold_text("Αθήνα"), "αθηνα");
        assert_eq!(fold_text("Ёлка"), "елка");
        assert_eq!(fold_text("Łódź"), "lodz");
        assert_eq!(fold_text("Cafe\u{0301}"), "cafe");
    }

    #[test]
    fn with_nothing_typed_every_option_is_offered() {
        assert_eq!(labels("").len(), 5);
        assert_eq!(labels("   ").len(), 5);
    }

    #[test]
    fn the_options_that_start_with_what_was_typed_come_first() {
        assert_eq!(labels("sa"), ["São Paulo", "Busan", "Osaka"]);
        assert_eq!(labels("SAO p"), ["São Paulo"]);
    }

    #[test]
    fn nothing_matches_what_no_label_holds() {
        assert_eq!(labels("tokyo"), Vec::<String>::new());
    }

    /// A window holding one combobox of cities, which keeps what was chosen.
    struct Picker {
        city: SharedString,
        chosen: Rc<RefCell<Vec<SharedString>>>,
    }

    impl Render for Picker {
        fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
            div().size_full().child(
                Combobox::new("city", "City", cities())
                    .value(self.city.clone())
                    .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                        this.city = value.clone();
                        this.chosen.borrow_mut().push(value.clone());
                        cx.notify();
                    })),
            )
        }
    }

    fn open_picker(cx: &mut TestAppContext) -> (Rc<RefCell<Vec<SharedString>>>, VisualTestContext) {
        cx.update(init);
        let chosen = Rc::new(RefCell::new(Vec::new()));
        let (_, window) = cx.add_window_view(|_, _| Picker {
            city: "Lisbon".into(),
            chosen: chosen.clone(),
        });
        let window = window.clone();
        (chosen, window)
    }

    /// Into the field, as Tab would in an app (Tab is bound by the app's root view, which a test
    /// window has not), with its text selected, so that what is typed replaces "Lisbon".
    fn focus_field(window: &mut VisualTestContext) {
        window.update(|window, cx| window.focus_next(cx));
        window.dispatch_action(SelectAll);
    }

    #[gpui_kit::test]
    fn typing_narrows_the_list_and_enter_chooses_the_first_match(cx: &mut TestAppContext) {
        let (chosen, mut window) = open_picker(cx);
        focus_field(&mut window);
        window.simulate_input("sa");
        window.simulate_keystrokes("enter");
        assert_eq!(*chosen.borrow(), ["São Paulo"]);
    }

    #[gpui_kit::test]
    fn the_arrow_keys_move_the_highlight_that_enter_chooses(cx: &mut TestAppContext) {
        let (chosen, mut window) = open_picker(cx);
        focus_field(&mut window);
        window.simulate_input("sa");
        window.simulate_keystrokes("down enter");
        assert_eq!(*chosen.borrow(), ["Busan"]);
    }

    #[gpui_kit::test]
    fn escape_closes_the_list_without_choosing(cx: &mut TestAppContext) {
        let (chosen, mut window) = open_picker(cx);
        focus_field(&mut window);
        window.simulate_input("sa");
        window.simulate_keystrokes("escape enter");
        assert!(chosen.borrow().is_empty(), "{:?}", chosen.borrow());
    }

    struct MultiPicker {
        values: Vec<SharedString>,
        history: Rc<RefCell<Vec<Vec<SharedString>>>>,
    }

    impl Render for MultiPicker {
        fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
            div().size_full().child(
                Combobox::multiple("cities", "Cities", cities())
                    .values(self.values.clone())
                    .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                        this.values = values.to_vec();
                        this.history.borrow_mut().push(values.to_vec());
                        cx.notify();
                    })),
            )
        }
    }

    #[gpui_kit::test]
    fn multiple_mode_toggles_in_option_order_and_backspace_removes_last_tag(
        cx: &mut TestAppContext,
    ) {
        cx.update(init);
        let history = Rc::new(RefCell::new(Vec::new()));
        let (_, window) = cx.add_window_view(|_, _| MultiPicker {
            values: Vec::new(),
            history: history.clone(),
        });
        let mut window = window.clone();
        window.update(|window, cx| window.focus_next(cx));
        // Type "os" -> matches "Osaka", Enter chooses it and keeps list open with cleared query.
        window.simulate_input("os");
        window.simulate_keystrokes("enter");
        // Type "se" -> matches "Seoul", Enter adds it before "Osaka" (in `cities()` order).
        window.simulate_input("se");
        window.simulate_keystrokes("enter");
        // Backspace on the now-empty input removes the last tag ("Osaka").
        window.simulate_keystrokes("backspace");
        assert_eq!(
            *history.borrow(),
            vec![
                vec![SharedString::from("Osaka")],
                vec![SharedString::from("Seoul"), SharedString::from("Osaka")],
                vec![SharedString::from("Seoul")],
            ]
        );
    }
}
