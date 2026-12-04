//! The combobox: a field that finds an option of a long list by part of its name.

use std::cell::Cell;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::input::{Enter, Escape, InputEvent, InputState, MoveDown, MoveUp};
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, AppContext as _, Bounds, Context, ElementId, Entity, InteractiveElement as _, IntoElement,
    MouseButton, ParentElement as _, Pixels, Point, Refineable as _, RenderOnce, Role,
    ScrollHandle, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Subscription, Window, accesskit, anchored, deferred, div, px,
};

use crate::a11y::a11y_live;
use crate::components::{TextField, shadow};
use crate::controls::{IconSize, Step, ValueHandler, icon, move_index};
use crate::direction::{DirectionalExt as _, direction};
use crate::labels::labels;
use crate::overlays::SelectOption;
use crate::theme::{TypographyExt as _, color, palette, theme};

/// How many rows the list shows before it scrolls, as a select's does.
const ROWS: f32 = 8.0;

/// Text as a combobox compares it: in lower case, without accents and with runs of white space
/// as one, so that "sao paulo" finds "São Paulo". Rust's standard library has no Unicode
/// decomposition, so the letters of Latin-1 and Latin Extended-A lose their accents through a
/// table, as Flutter's do.
pub(crate) fn fold_text(text: &str) -> String {
    let plain: String = text.chars().map(strip_accent).collect();
    plain
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

const ACCENTED: &str = "ÀÁÂÃÄÅàáâãäåĀāĂăĄąÇçĆćĈĉĊċČčĎďĐđÈÉÊËèéêëĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħÌÍÎÏìíîïĨĩĪīĬĭĮįİıĴĵĶķĹĺĻļĽľĿŀŁłÑñŃńŅņŇňÒÓÔÕÖØòóôõöøŌōŎŏŐőŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŦŧÙÚÛÜùúûüŨũŪūŬŭŮůŰűŲųŴŵÝýÿŶŷŸŹźŻżŽž";
const PLAIN: &str = "AAAAAAaaaaaaAaAaAaCcCcCcCcCcDdDdEEEEeeeeEeEeEeEeEeGgGgGgGgHhHhIIIIiiiiIiIiIiIiIiJjKkLlLlLlLlLlNnNnNnNnOOOOOOooooooOoOoOoRrRrRrSsSsSsSsTtTtTtUUUUuuuuUuUuUuUuUuUuWwYyyYyYZzZzZz";

fn strip_accent(c: char) -> char {
    ACCENTED
        .chars()
        .position(|accented| accented == c)
        .and_then(|index| PLAIN.chars().nth(index))
        .unwrap_or(c)
}

/// The places in `options` of those whose label holds `query`, in their own order, those whose
/// label starts with it first. With nothing typed, every option. The same as the web's
/// (`matchOptions`).
pub(crate) fn match_options(options: &[SelectOption], query: &str) -> Vec<usize> {
    let wanted = fold_text(query);
    if wanted.is_empty() {
        return (0..options.len()).collect();
    }
    let (starting, holding): (Vec<_>, Vec<_>) = options
        .iter()
        .enumerate()
        .map(|(index, option)| (index, fold_text(&option.label)))
        .filter(|(_, label)| label.contains(&wanted))
        .partition(|(_, label)| label.starts_with(&wanted));
    starting
        .into_iter()
        .chain(holding)
        .map(|(index, _)| index)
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
    _subscription: Subscription,
}

impl ComboState {
    /// The places of the options the list shows, and the row among them that Enter chooses: the
    /// one the arrow keys reached, or the first match while the person types. Read when a key is
    /// pressed, since a key can come before the frame that shows what the last one did.
    fn rows(&self, options: &[SelectOption], cx: &App) -> (Vec<usize>, Option<usize>) {
        let query = self.input.read(cx).value();
        let shown = match_options(options, if self.typing { &query } else { "" });
        let active = self
            .highlighted
            .filter(|row| *row < shown.len())
            .or_else(|| (self.typing && !shown.is_empty()).then_some(0));
        (shown, active)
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

/// A field for choosing one option from a long list by typing part of its name. As the person
/// types, the options whose label holds what was typed open under the field, those that start
/// with it first, and the first is highlighted, so Enter chooses it; the arrow keys move the
/// highlight while the focus stays in the field. Choosing an option calls `on_change`, puts its
/// label in the field and closes the list. Escape closes the list, and leaving the field puts
/// back the chosen option's label: only an option can be chosen. When nothing matches, the list
/// says so, with `no_matches` from the registered labels unless given `.empty_label`.
///
/// The combobox keeps its own input state, keyed by its id.
#[derive(IntoElement)]
pub struct Combobox {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    options: Vec<SelectOption>,
    value: Option<SharedString>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    empty_label: Option<SharedString>,
    disabled: bool,
    on_change: Option<ValueHandler>,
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
            placeholder: None,
            description: None,
            error: None,
            empty_label: None,
            disabled: false,
            on_change: None,
        }
    }

    /// The value of the chosen option. Nothing is chosen unless this is set.
    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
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
        let chosen: SharedString = self
            .value
            .as_ref()
            .and_then(|value| self.options.iter().find(|option| &option.value == value))
            .map_or_default(|option| option.label.clone());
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
                |state: &mut ComboState, _, event: &InputEvent, window, cx| match event {
                    InputEvent::Change => {
                        state.typing = true;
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
        let choose = {
            let (state, options, on_change) = (state.clone(), options.clone(), on_change);
            Rc::new(move |row: usize, window: &mut Window, cx: &mut App| {
                let (shown, _) = state.read(cx).rows(&options, cx);
                let Some(option) = shown.get(row).and_then(|index| options.get(*index)) else {
                    return;
                };
                if let Some(on_change) = &on_change {
                    on_change(&option.value, window, cx);
                }
                let label = option.label.clone();
                state.update(cx, |state, cx| {
                    state.chosen = label;
                    state.restore(window, cx);
                });
            })
        };

        let list = (open && !self.disabled).then(|| {
            let empty_label = self.empty_label.unwrap_or_else(|| labels(cx).no_matches);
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
                // label back.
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
                })
                .children(shown.iter().enumerate().map(|(row, index)| {
                    let option = &options[*index];
                    let selected = chosen_value.as_ref() == Some(&option.value);
                    let highlighted = active == Some(row);
                    let choose = choose.clone();
                    div()
                        .id((self.id.clone(), format!("option-{}", option.value)))
                        .role(Role::ListBoxOption)
                        .aria_label(option.label.clone())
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
                }));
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

        let field_element = TextField::new(self.label.clone(), &input)
            .role(Role::ComboBox)
            .when_some(self.description, TextField::description)
            .error(self.error)
            .disabled(self.disabled)
            .trailing(
                icon(tokens::Icon::ChevronsUpDown)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.field_placeholder)),
            )
            .when_some(list, TextField::below);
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
                                state.scroll.scroll_to_item(row);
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
                                state.scroll.scroll_to_item(row);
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
}
