//! The combobox: a field that finds an option of a long list by part of its name.

use std::cell::Cell;
use std::cell::RefCell;
use std::collections::HashSet;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::component::input::{
    Backspace, Enter, Escape, Input, InputEvent, InputState, MoveDown, MoveUp,
};
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, AppContext as _, Bounds, Context, ElementId, Entity, Focusable as _,
    InteractiveElement as _, IntoElement, MouseButton, ParentElement as _, Pixels, Point,
    Refineable as _, RenderOnce, Role, ScrollHandle, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Subscription, Window, accesskit, anchored, deferred, div, px,
};

use crate::a11y::NodeFlags;
use crate::a11y::a11y_disabled;
use crate::a11y::a11y_flags;
use crate::a11y::a11y_live;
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
use crate::controls::focus_handle;
use crate::controls::icon;
use crate::controls::move_index;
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

type ValuesHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

/// How many rows the list shows before it scrolls, as a select's does.
const ROWS: f32 = 8.0;

/// Text as a combobox compares it: in lower case, without accents and with runs of white space
/// as one, so that "sao paulo" finds "São Paulo", "pho" finds "Phở", and "αθηνα" finds "Αθήνα".
/// Uses Unicode NFD decomposition to strip combining diacritics, plus folding for Latin letters
/// that do not decompose in NFD (such as `đ`, `ł`, `ø`).
pub(crate) fn fold_text(text: &str) -> String {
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
        .map(|option| fold_text(&option.label))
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
                .all(|(label, option)| *label == option.label);
        if !same {
            self.labels = options.iter().map(|option| option.label.clone()).collect();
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

/// Selected values normalized to `options` order, deduplicated and filtered to known options.
fn ordered_values(options: &[SelectOption], values: &[SharedString]) -> Vec<SharedString> {
    if values.is_empty() {
        return Vec::new();
    }
    let chosen: HashSet<&SharedString> = values.iter().collect();
    options
        .iter()
        .filter(|option| chosen.contains(&option.value))
        .map(|option| option.value.clone())
        .collect()
}

/// Toggles `value` inside `values`, returning the updated selection in `options` order.
fn toggle_value(
    options: &[SelectOption],
    values: &[SharedString],
    value: &SharedString,
) -> Vec<SharedString> {
    let had = values.contains(value);
    let mut chosen: HashSet<&SharedString> = values.iter().collect();
    if had {
        chosen.remove(value);
    } else {
        chosen.insert(value);
    }
    options
        .iter()
        .filter(|option| chosen.contains(&option.value))
        .map(|option| option.value.clone())
        .collect()
}

/// What a combobox keeps from frame to frame: its input, and what the person is doing with it.
struct ComboState {
    input: Entity<InputState>,
    /// The person has typed since the field last showed the chosen label: the list is narrowed.
    typing: bool,
    open: bool,
    /// The row the arrow keys reached, by its place among those shown.
    highlighted: Option<usize>,
    /// The chosen option's label, which the field goes back to.
    chosen: SharedString,
    /// Where the field was last drawn, which the list is placed under and as wide as.
    field: Rc<Cell<Bounds<Pixels>>>,
    scroll: ScrollHandle,
    matches: RefCell<Matches>,
    /// Where the rows of a long list are, which draws only those in view (`virtual_rows`).
    rows: VirtualList,
    _subscription: Subscription,
}

impl ComboState {
    /// The places of the options the list shows, and the row among them that Enter chooses: the
    /// one the arrow keys reached, or the first match while the person types. Read when a key is
    /// pressed, since a key can come before the frame that shows what the last one did.
    fn rows(&self, options: &[SelectOption], cx: &App) -> (Rc<[usize]>, Option<usize>) {
        let query = self.input.read(cx).value();
        let shown = self
            .matches
            .borrow_mut()
            .of(options, if self.typing { &query } else { "" });
        let active = self
            .highlighted
            .filter(|row| *row < shown.len())
            .or_else(|| (self.typing && !shown.is_empty()).then_some(0));
        (shown, active)
    }

    /// Scrolls the list to the row the highlight moved to, among `shown` rows.
    fn reveal(&self, row: usize, shown: usize, cx: &App) {
        if shown >= VIRTUAL_ROWS_FROM {
            let t = theme(cx);
            self.rows
                .reveal(row, &self.scroll, px(t.space.s1 + t.border.width_thin));
        } else {
            self.scroll.scroll_to_item(row);
        }
    }

    fn restore(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        self.typing = false;
        self.open = false;
        self.highlighted = None;
        let chosen = self.chosen.clone();
        self.input
            .update(cx, |input, cx| input.set_value(chosen, window, cx));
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
        let selected_values = Rc::new(ordered_values(&self.options, &self.values));
        let chosen: SharedString = if multiple {
            SharedString::default()
        } else {
            self.value
                .as_ref()
                .and_then(|value| self.options.iter().find(|option| &option.value == value))
                .map_or_default(|option| option.label.clone())
        };
        let placeholder = self.placeholder.clone().unwrap_or_default();
        let state = window.use_keyed_state((self.id.clone(), "combobox"), cx, |window, cx| {
            let input = cx.new(|cx| {
                InputState::new(window, cx)
                    .placeholder(placeholder)
                    .default_value(chosen.clone())
            });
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
                chosen: chosen.clone(),
                field: Rc::new(Cell::new(Bounds::default())),
                scroll: ScrollHandle::new(),
                matches: RefCell::default(),
                rows: VirtualList::default(),
                _subscription: subscription,
            }
        });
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
            if self.disabled {
                state.open = false;
            }
            (state.open, state.input.clone(), state.field.clone())
        });
        let options = Rc::new(self.options);
        let (shown, active) = state.read(cx).rows(&options, cx);
        let on_change = self.on_change.clone();
        let on_values_change = self.on_values_change.clone();
        let choose = {
            let (state, options, selected_values, on_change, on_values_change) = (
                state.clone(),
                options.clone(),
                selected_values.clone(),
                on_change,
                on_values_change.clone(),
            );
            Rc::new(move |row: usize, window: &mut Window, cx: &mut App| {
                let (shown, _) = state.read(cx).rows(&options, cx);
                let Some(option) = shown.get(row).and_then(|index| options.get(*index)) else {
                    return;
                };
                if multiple {
                    let next = toggle_value(&options, &selected_values, &option.value);
                    if let Some(on_values_change) = &on_values_change {
                        on_values_change(&next, window, cx);
                    }
                    state.update(cx, |state, cx| {
                        state.typing = false;
                        state.highlighted = None;
                        state.open = true;
                        state
                            .input
                            .update(cx, |input, cx| input.set_value("", window, cx));
                        cx.notify();
                    });
                } else {
                    if let Some(on_change) = &on_change {
                        on_change(&option.value, window, cx);
                    }
                    let label = option.label.clone();
                    state.update(cx, |state, cx| {
                        state.chosen = label;
                        state.restore(window, cx);
                    });
                }
            })
        };

        let list = (open && !self.disabled).then(|| {
            let empty_label = self
                .empty_label
                .unwrap_or_else(|| current_labels.no_matches.clone());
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
            let draw = {
                let (id, options, shown) = (self.id.clone(), options.clone(), shown.clone());
                let (selected_values, choose) = (selected_values.clone(), choose.clone());
                move |row: usize| {
                    let option = &options[shown[row]];
                    let selected = if multiple {
                        selected_values.contains(&option.value)
                    } else {
                        chosen_value.as_ref() == Some(&option.value)
                    };
                    let highlighted = active == Some(row);
                    let choose = choose.clone();
                    div()
                        .id((id.clone(), format!("option-{}", option.value)))
                        .role(Role::ListBoxOption)
                        .aria_label(option.label.clone())
                        // A row that is not drawn cannot be counted: each says its place.
                        .when(long, |option| {
                            option.aria_position_in_set(row + 1).aria_size_of_set(count)
                        })
                        .when_some(option.description.clone(), |row, description| {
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
                        .text_color(color(c.menu_text))
                        .cursor_pointer()
                        .when(highlighted, |row| {
                            row.bg(color(c.menu_item_background_hover))
                        })
                        .hover(|row| row.bg(color(c.menu_item_background_hover)))
                        .active(|row| row.bg(color(c.menu_item_background_pressed)))
                        // The focus stays in the field, where the person types.
                        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                        .on_click(move |_, window, cx| choose(row, window, cx))
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .flex_1()
                                .min_w_0()
                                .child(div().truncate().child(option.label.clone()))
                                .when_some(option.description.clone(), |words, description| {
                                    words.child(
                                        div()
                                            .truncate()
                                            .typography(t.typography.footnote)
                                            .text_color(color(c.text_secondary))
                                            .child(description),
                                    )
                                }),
                        )
                        .when(selected, |row| {
                            row.child(icon(tokens::Icon::Check).icon_size(IconSize::Sm))
                        })
                        .into_any_element()
                }
            };
            let surface = if long {
                let (kinds, shown) = (options.clone(), shown.clone());
                let plain = t
                    .pointer
                    .list_row_compact
                    .max(t.typography.detail.line_height_px() + t.space.s1 * 2.0);
                let described = t.pointer.list_row_compact.max(
                    t.typography.detail.line_height_px()
                        + t.typography.footnote.line_height_px()
                        + t.space.s1 * 2.0,
                );
                surface.child(
                    VirtualRows::new(&state.read(cx).rows, count, px(plain), move |row, _, _| {
                        draw(row)
                    })
                    // A row is one line or, with a description, two.
                    .kinds(move |row| match kinds[shown[row]].description {
                        None => (0, plain),
                        Some(_) => (1, described),
                    }),
                )
            } else {
                surface.children((0..count).map(draw))
            };
            let surface = a11y_flags(
                surface,
                NodeFlags {
                    multiselectable: multiple,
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
            let tags = options
                .iter()
                .filter(|option| selected_values.contains(&option.value))
                .map(|option| {
                    let remove_id: ElementId =
                        (self.id.clone(), format!("remove-{}", option.value)).into();
                    let remove_focus = focus_handle(&remove_id, window, cx);
                    let remove_focused = !disabled && remove_focus.is_focused(window);
                    let remove_label: SharedString = current_labels
                        .remove_item
                        .replace("{name}", option.label.as_ref())
                        .into();
                    let options_for_remove = options.clone();
                    let values_for_remove = selected_values.clone();
                    let value_to_remove = option.value.clone();
                    let handler = on_values_change.clone();
                    let remove_btn = div()
                        .id(remove_id)
                        .role(Role::Button)
                        .aria_label(remove_label)
                        .flex()
                        .flex_none()
                        .items_center()
                        .justify_center()
                        .size(px(t.pointer.target_min))
                        .rounded_full()
                        .when(!disabled, |btn| {
                            btn.cursor_pointer()
                                .track_focus(&remove_focus.tab_index(0).tab_stop(true))
                                .hover(|btn| btn.bg(color(c.chip_background_hover)))
                                .active(|btn| btn.bg(color(c.chip_background_pressed)))
                                .on_mouse_down(MouseButton::Left, |_, window, cx| {
                                    window.prevent_default();
                                    cx.stop_propagation();
                                })
                                .on_click(move |_, window, cx| {
                                    let next = toggle_value(
                                        &options_for_remove,
                                        &values_for_remove,
                                        &value_to_remove,
                                    );
                                    if let Some(handler) = &handler {
                                        handler(&next, window, cx);
                                    }
                                })
                        })
                        .when(remove_focused, |btn| btn.focus_ring_style(window, cx))
                        .child(icon(tokens::Icon::X).icon_size(IconSize::Sm));
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .flex_none()
                        .items_center()
                        .gap(px(t.space.s1))
                        .ps_in(dir, px(t.space.s2))
                        .pe_in(dir, px(t.space.s1))
                        .py(px(t.space.s0_5))
                        .rounded_full()
                        .bg(color(if disabled {
                            c.chip_disabled_background
                        } else {
                            c.chip_background
                        }))
                        .text_color(color(if disabled {
                            c.chip_disabled_text
                        } else {
                            c.chip_text
                        }))
                        .typography(t.typography.footnote)
                        .child(option.label.clone())
                        .child(a11y_disabled(remove_btn, disabled))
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
                .child(
                    icon(tokens::Icon::ChevronsUpDown)
                        .icon_size(IconSize::Sm)
                        .text_color(color(c.field_placeholder)),
                );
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
                .trailing(
                    icon(tokens::Icon::ChevronsUpDown)
                        .icon_size(IconSize::Sm)
                        .text_color(color(c.field_placeholder)),
                )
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
                    state.update(cx, |state, cx| {
                        if state.open {
                            let (shown, active) = state.rows(&options, cx);
                            state.highlighted = move_index(active, shown.len(), Step::Next);
                            if let Some(row) = state.highlighted {
                                state.reveal(row, shown.len(), cx);
                            }
                        } else {
                            state.open = true;
                        }
                        cx.notify();
                    });
                }
            })
            .capture_action({
                let (state, options) = (state.clone(), options.clone());
                move |_: &MoveUp, _, cx| {
                    state.update(cx, |state, cx| {
                        if state.open {
                            let (shown, active) = state.rows(&options, cx);
                            state.highlighted = move_index(active, shown.len(), Step::Previous);
                            if let Some(row) = state.highlighted {
                                state.reveal(row, shown.len(), cx);
                            }
                        } else {
                            state.open = true;
                        }
                        cx.notify();
                    });
                }
            })
            .capture_action({
                let state = state.clone();
                move |_: &Escape, _, cx| {
                    if !state.read(cx).open {
                        cx.propagate();
                        return;
                    }
                    state.update(cx, |state, cx| {
                        state.open = false;
                        state.highlighted = None;
                        cx.notify();
                    });
                }
            })
            .capture_action({
                let (state, options, choose) = (state.clone(), options, choose.clone());
                move |_: &Enter, window, cx| {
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
