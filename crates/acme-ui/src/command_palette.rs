//! Keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for pointer clients.

use std::collections::HashMap;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::component::input::Enter;
use gpui_kit::component::input::Escape;
use gpui_kit::component::input::Input;
use gpui_kit::component::input::InputEvent;
use gpui_kit::component::input::InputState;
use gpui_kit::component::input::MoveDown;
use gpui_kit::component::input::MoveEnd;
use gpui_kit::component::input::MoveHome;
use gpui_kit::component::input::MoveUp;
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, AppContext as _, Context, ElementId, Entity, InteractiveElement as _, IntoElement,
    Keystroke, MouseButton, ParentElement as _, Point, Refineable as _, RenderOnce, Role,
    ScrollHandle, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Subscription, Window, accesskit, div, px,
};

use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::a11y::a11y_live;
use crate::combobox::fold_text;
use crate::components::shadow;
use crate::controls::IconSize;
use crate::controls::Step;
use crate::controls::composes;
use crate::controls::icon;
use crate::controls::move_index;
use crate::direction::DirectionalExt as _;
use crate::direction::direction;
use crate::kbd::Kbd;
use crate::labels::labels;
use crate::modal::ModalLayer;
use crate::modal::modal_focus;
use crate::overlays::CloseHandler;
use crate::theme::TypographyExt as _;
use crate::theme::color;
use crate::theme::palette;
use crate::theme::theme;
use crate::virtual_rows::VIRTUAL_ROWS_FROM;
use crate::virtual_rows::VirtualList;
use crate::virtual_rows::VirtualRows;

#[derive(Debug, Clone)]
pub struct CommandPaletteItem {
    pub id: SharedString,
    pub label: SharedString,
    pub description: Option<SharedString>,
    pub group: Option<SharedString>,
    pub shortcut: Option<SharedString>,
    pub disabled: bool,
    pub keywords: Vec<SharedString>,
}

impl CommandPaletteItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            description: None,
            group: None,
            shortcut: None,
            disabled: false,
            keywords: Vec::new(),
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// The name this command and those of the same group are listed under.
    pub fn group(mut self, group: impl Into<SharedString>) -> Self {
        self.group = Some(group.into());
        self
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;
type SelectHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;
type QueryHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Commands to search and run, over the whole window. What is typed narrows them, by their labels,
/// descriptions, groups and keywords; the arrow keys, Home and End go through those that can be
/// chosen, and Enter chooses. The app opens and closes it: `on_open_change` asks for both.
///
/// An app that searches by itself, such as on a server, turns [`filter`](Self::filter) off, gives
/// the commands that answer what [`on_query_change`](Self::on_query_change) told it, and says with
/// [`loading`](Self::loading) that an answer is on its way.
#[derive(IntoElement)]
pub struct CommandPalette {
    id: ElementId,
    open: bool,
    label: SharedString,
    commands: Vec<CommandPaletteItem>,
    placeholder: Option<SharedString>,
    empty: Option<SharedString>,
    shortcut: bool,
    on_open_change: Option<OpenChangeHandler>,
    on_select: Option<SelectHandler>,
    filter: bool,
    loading: bool,
    on_query_change: Option<QueryHandler>,
    style: StyleRefinement,
}

impl CommandPalette {
    pub fn new(
        id: impl Into<ElementId>,
        open: bool,
        label: impl Into<SharedString>,
        commands: impl IntoIterator<Item = CommandPaletteItem>,
    ) -> Self {
        Self {
            id: id.into(),
            open,
            label: label.into(),
            commands: commands.into_iter().collect(),
            placeholder: None,
            empty: None,
            shortcut: true,
            on_open_change: None,
            on_select: None,
            filter: true,
            loading: false,
            on_query_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = label.into();
        self
    }

    pub fn commands(mut self, commands: impl IntoIterator<Item = CommandPaletteItem>) -> Self {
        self.commands = commands.into_iter().collect();
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    /// Whether Command and K (Control and K off macOS) asks to open and to close it, while it is
    /// drawn, open or not. It does unless this is `false`.
    pub const fn shortcut(mut self, shortcut: bool) -> Self {
        self.shortcut = shortcut;
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }

    pub fn on_select(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }

    /// `false` lists the commands as they are given, whatever is typed, for an app that searches
    /// by itself.
    pub const fn filter(mut self, filter: bool) -> Self {
        self.filter = filter;
        self
    }

    /// While the app gets the commands: an empty list says so, with `state_loading` from the
    /// labels, in place of saying that nothing matches. Commands already listed stay.
    pub const fn loading(mut self, loading: bool) -> Self {
        self.loading = loading;
        self
    }

    /// Called with what is typed, once each time it changes, and with nothing as the palette
    /// opens again, where its field is empty.
    pub fn on_query_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_query_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for CommandPalette {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// How wide the palette is in a window that has the room.
const WIDTH: f32 = 520.0;

/// How high the list of commands gets before it scrolls.
const LIST_HEIGHT: f32 = 320.0;

/// How far down the window the palette is, as a share of its height.
const FROM_TOP: f32 = 0.12;

/// A line of the list: the name of a group, or a command by its place among those given.
#[derive(Debug, Clone, PartialEq, Eq)]
enum Line {
    Heading(SharedString),
    Command(usize),
}

/// How well a command answers `words`, those of the query `needle`, from 0, the best: its label
/// starts with the query, words of its label start with every one, its label holds every one, or
/// they are in `all` it is searched by. `None` where one is in none of them. The same as the web's
/// `commandRank`.
fn command_rank(label: &str, all: &str, needle: &str, words: &[&str]) -> Option<usize> {
    // A word of the label starts after anything but a letter or a digit.
    let starts_word = |word: &str| {
        label.match_indices(word).any(|(at, _)| {
            !label[..at]
                .chars()
                .next_back()
                .is_some_and(char::is_alphanumeric)
        })
    };
    if !words.iter().all(|word| all.contains(word)) {
        return None;
    }
    if label.starts_with(needle) {
        return Some(0);
    }
    if words.iter().all(|word| starts_word(word)) {
        return Some(1);
    }
    Some(if words.iter().all(|word| label.contains(word)) {
        2
    } else {
        3
    })
}

/// Everything a command is found by, as the search compares it.
fn haystack(item: &CommandPaletteItem) -> String {
    let texts = [
        Some(&item.label),
        item.description.as_ref(),
        item.group.as_ref(),
    ];
    let texts: Vec<&str> = texts
        .into_iter()
        .flatten()
        .chain(&item.keywords)
        .map(AsRef::as_ref)
        .collect();
    texts.join("\n")
}

/// The commands at `found`, group by group: the groups and the commands of each in the order they
/// are in there, and those without a group together, where the first of them is. The same as the
/// web's `groupCommands`.
fn group_commands(
    commands: &[CommandPaletteItem],
    found: &[usize],
) -> Vec<(Option<SharedString>, Vec<usize>)> {
    let mut groups: Vec<(Option<SharedString>, Vec<usize>)> = Vec::new();
    let mut places: HashMap<Option<SharedString>, usize> = HashMap::new();
    for &index in found {
        let group = &commands[index].group;
        let place = *places.entry(group.clone()).or_insert_with(|| {
            groups.push((group.clone(), Vec::new()));
            groups.len() - 1
        });
        groups[place].1.push(index);
    }
    groups
}

/// The place among `shown` that a step leads to, past the commands that cannot be chosen.
fn step_to(
    commands: &[CommandPaletteItem],
    shown: &[usize],
    from: Option<usize>,
    step: Step,
) -> Option<usize> {
    let enabled: Vec<usize> = (0..shown.len())
        .filter(|&place| !commands[shown[place]].disabled)
        .collect();
    let current = from.and_then(|from| enabled.iter().position(|&place| place == from));
    move_index(current, enabled.len(), step).map(|place| enabled[place])
}

/// What a command is searched by.
#[derive(Default)]
struct Folded {
    /// The text it was folded from.
    source: String,
    label: String,
    all: String,
}

/// What the palette keeps from frame to frame, and what it was last given.
struct PaletteState {
    input: Entity<InputState>,
    placeholder: SharedString,
    open: bool,
    commands: Rc<[CommandPaletteItem]>,
    /// What each command is found by, from when it was last searched.
    folded: Vec<Folded>,
    /// The commands that hold what was typed, in the order they are listed.
    shown: Rc<[usize]>,
    /// The command the arrow keys or the pointer reached.
    reached: Option<SharedString>,
    shortcut: bool,
    on_open_change: Option<OpenChangeHandler>,
    on_select: Option<SelectHandler>,
    on_query_change: Option<QueryHandler>,
    /// What the app was last told is typed.
    told: SharedString,
    scroll: ScrollHandle,
    rows: VirtualList,
    _changes: Subscription,
    _keys: Subscription,
}

impl PaletteState {
    fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let input = cx.new(|cx| InputState::new(window, cx));
        let changes = cx.subscribe_in(&input, window, |state: &mut Self, _, event, window, cx| {
            if matches!(event, InputEvent::Change) {
                state.reached = None;
                state.scroll.set_offset(Point::default());
                state.tell(window, cx);
                cx.notify();
            }
        });
        // Before the focused field takes the key, wherever in the window that is.
        let (state, home) = (cx.weak_entity(), window.window_handle());
        let keys = cx.intercept_keystrokes(move |event, window, cx| {
            let Keystroke { key, modifiers, .. } = &event.keystroke;
            let ours =
                key == "k" && modifiers.secondary(cx) && modifiers.number_of_modifiers() == 1;
            if !ours || window.window_handle() != home {
                return;
            }
            let asked = state.upgrade().and_then(|state| {
                let state = state.read(cx);
                let ask = state.on_open_change.clone().filter(|_| state.shortcut);
                ask.map(|ask| (ask, !state.open))
            });
            if let Some((ask, open)) = asked {
                cx.stop_propagation();
                ask(open, window, cx);
            }
        });
        Self {
            input,
            placeholder: SharedString::default(),
            open: false,
            commands: Rc::from([]),
            folded: Vec::new(),
            shown: Rc::from([]),
            reached: None,
            shortcut: false,
            on_open_change: None,
            on_select: None,
            on_query_change: None,
            told: SharedString::default(),
            scroll: ScrollHandle::new(),
            rows: VirtualList::default(),
            _changes: changes,
            _keys: keys,
        }
    }

    /// Tells the app what is typed, once each time it changes. After what is going on has ended,
    /// so that the app may read and change anything, also when this is called while the palette
    /// is drawn.
    fn tell(&mut self, window: &Window, cx: &mut Context<Self>) {
        let query = self.input.read(cx).value();
        if query == self.told {
            return;
        }
        self.told = query.clone();
        if let Some(handler) = self.on_query_change.clone() {
            window.defer(cx, move |window, cx| handler(&query, window, cx));
        }
    }

    /// The commands that hold every word of `query`, in any order, by their places: the best
    /// answers first, and those that answer as well as each other in the order they were given.
    fn matching(&mut self, query: &str) -> Vec<usize> {
        let query = fold_text(query);
        if query.is_empty() {
            return (0..self.commands.len()).collect();
        }
        self.folded
            .resize_with(self.commands.len(), Default::default);
        let words: Vec<&str> = query.split(' ').collect();
        let mut ranked: [Vec<usize>; 4] = Default::default();
        for (index, (item, kept)) in self.commands.iter().zip(&mut self.folded).enumerate() {
            let source = haystack(item);
            if kept.source != source {
                *kept = Folded {
                    label: fold_text(&item.label),
                    all: fold_text(&source),
                    source,
                };
            }
            if let Some(rank) = command_rank(&kept.label, &kept.all, &query, &words) {
                ranked[rank].push(index);
            }
        }
        ranked.concat()
    }

    /// The place among those shown of the command Enter chooses: the one reached, or the first
    /// that can be chosen.
    fn active(&self) -> Option<usize> {
        let reached = self.reached.as_ref().and_then(|id| {
            self.shown.iter().position(|&index| {
                let item = &self.commands[index];
                item.id == *id && !item.disabled
            })
        });
        reached.or_else(|| step_to(&self.commands, &self.shown, None, Step::First))
    }

    fn step(&mut self, step: Step, cx: &mut Context<Self>) {
        if let Some(place) = step_to(&self.commands, &self.shown, self.active(), step) {
            self.reached = Some(self.commands[self.shown[place]].id.clone());
            if self.shown.len() >= VIRTUAL_ROWS_FROM {
                let line = self.line_of(place);
                self.rows.reveal(line, &self.scroll, px(theme(cx).space.s2));
            } else {
                self.scroll.scroll_to_item(self.line_of(place));
            }
            cx.notify();
        }
    }

    /// The line a command is on, below the names of the groups before it.
    fn line_of(&self, place: usize) -> usize {
        let mut headings = 0;
        let mut last = None;
        for &index in &self.shown[..=place] {
            let group = &self.commands[index].group;
            if last != Some(group) {
                headings += usize::from(group.is_some());
                last = Some(group);
            }
        }
        place + headings
    }
}

/// Tells the app what was chosen, and asks it to close the palette.
fn choose(state: &Entity<PaletteState>, id: &SharedString, window: &mut Window, cx: &mut App) {
    let kept = state.read(cx);
    let (on_select, on_open_change) = (kept.on_select.clone(), kept.on_open_change.clone());
    if let Some(on_select) = on_select {
        on_select(id, window, cx);
    }
    if let Some(on_open_change) = on_open_change {
        on_open_change(false, window, cx);
    }
}

impl RenderOnce for CommandPalette {
    #[expect(
        clippy::too_many_lines,
        reason = "the field, its keys and its list share the state read at the top"
    )]
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let id = self.id;
        let state = window.use_keyed_state((id.clone(), "palette"), cx, PaletteState::new);
        let focus = modal_focus(&(id.clone(), "layer").into(), self.open, window, cx);
        let placeholder = self.placeholder.unwrap_or_default();
        state.update(cx, |state, cx| {
            let opening = self.open && !state.open;
            state.open = self.open;
            state.shortcut = self.shortcut;
            state.on_open_change = self.on_open_change;
            state.on_select = self.on_select;
            state.on_query_change = self.on_query_change;
            state.commands = self.commands.into();
            let input = state.input.clone();
            if opening {
                state.reached = None;
                state.scroll.set_offset(Point::default());
                input.update(cx, |input, cx| {
                    input.set_value("", window, cx);
                    input.focus(window, cx);
                });
                state.tell(window, cx);
            }
            if state.placeholder != placeholder {
                state.placeholder = placeholder.clone();
                input.update(cx, |input, cx| {
                    input.set_placeholder(placeholder, window, cx);
                });
            }
            let typed = if self.filter {
                input.read(cx).value()
            } else {
                SharedString::default()
            };
            let found = state.matching(&typed);
            let groups = group_commands(&state.commands, &found);
            state.shown = groups.into_iter().flat_map(|(_, items)| items).collect();
            let commands = state.commands.clone();
            let gone = |id: &SharedString| !state.shown.iter().any(|&at| commands[at].id == *id);
            // Another answer of the app's search may not list the command the keys had reached:
            // they start again from the first, in view.
            if state.reached.as_ref().is_some_and(gone) {
                state.reached = None;
                state.scroll.set_offset(Point::default());
            }
        });
        if !self.open {
            return div().into_any_element();
        }

        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let kept = state.read(cx);
        let (commands, shown) = (kept.commands.clone(), kept.shown.clone());
        let active = kept.active().map(|place| shown[place]);
        let (input, scroll, rows) = (kept.input.clone(), kept.scroll.clone(), kept.rows.clone());
        let on_close = kept.on_open_change.clone().map(|ask| -> CloseHandler {
            Rc::new(move |(): &(), window, cx| ask(false, window, cx))
        });

        let heading = move |label: SharedString| {
            div()
                .flex()
                .flex_row_in(dir)
                .flex_none()
                .px(px(t.space.s2))
                .py(px(t.space.s1))
                .typography(t.typography.footnote)
                .text_color(color(c.text_secondary))
                .child(label)
                .into_any_element()
        };
        let count = shown.len();
        let command = {
            let (id, state, commands) = (id.clone(), state.clone(), commands.clone());
            move |index: usize, place: usize| {
                let item = &commands[index];
                let chosen = item.id.clone();
                let state = state.clone();
                let option = div()
                    .id((id.clone(), item.id.clone()))
                    .role(Role::ListBoxOption)
                    .aria_label(item.label.clone())
                    .when_some(item.description.clone(), |option, description| {
                        option.aria_description(description)
                    })
                    .aria_selected(active == Some(index))
                    .aria_position_in_set(place + 1)
                    .aria_size_of_set(count)
                    .flex()
                    .flex_row_in(dir)
                    .flex_none()
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s3))
                    .min_h(px(t.pointer.control_md))
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .rounded(px(t.radius.md))
                    .text_color(color(c.menu_text))
                    .when(active == Some(index), |option| {
                        option.bg(color(c.menu_item_background_hover))
                    })
                    // The focus stays in the field.
                    .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                    .map(|option| {
                        if item.disabled {
                            return option.opacity(0.5).cursor_not_allowed();
                        }
                        let reached = item.id.clone();
                        option
                            .cursor_pointer()
                            .active(|option| option.bg(color(c.menu_item_background_pressed)))
                            .on_mouse_move({
                                let state = state.clone();
                                move |_, _, cx| {
                                    if active != Some(index) {
                                        state.update(cx, |state, cx| {
                                            state.reached = Some(reached.clone());
                                            cx.notify();
                                        });
                                    }
                                }
                            })
                            .on_click(move |_, window, cx| choose(&state, &chosen, window, cx))
                    })
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .min_w_0()
                            .items_start_in(dir)
                            .child(
                                div()
                                    .typography(t.typography.label)
                                    .child(item.label.clone()),
                            )
                            .children(item.description.clone().map(|description| {
                                div()
                                    .typography(t.typography.detail)
                                    .text_color(color(c.text_secondary))
                                    .child(description)
                            })),
                    )
                    .children(item.shortcut.clone().map(Kbd::new));
                a11y_flags(
                    option,
                    NodeFlags {
                        disabled: item.disabled,
                        ..NodeFlags::default()
                    },
                )
                .into_any_element()
            }
        };

        let mut lines = Vec::with_capacity(count);
        for (group, items) in group_commands(&commands, &shown) {
            lines.extend(group.map(Line::Heading));
            lines.extend(items.into_iter().map(Line::Command));
        }
        let list = div()
            .id((id.clone(), "commands"))
            .role(Role::ListBox)
            .aria_label(self.label.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .p(px(t.space.s2))
            .max_h(px(LIST_HEIGHT))
            .overflow_y_scroll()
            .track_scroll(&scroll);
        let list = if count == 0 {
            let empty = if self.loading {
                labels(cx).state_loading
            } else {
                self.empty.unwrap_or_else(|| labels(cx).no_matches)
            };
            list.child(a11y_live(
                div()
                    .id((id.clone(), "empty"))
                    .role(Role::Status)
                    .aria_label(empty.clone())
                    .aria_value(empty.clone())
                    .px(px(t.space.s3))
                    .py(px(t.space.s5))
                    .text_center()
                    .typography(t.typography.body)
                    .text_color(color(c.text_secondary))
                    .child(empty),
                accesskit::Live::Polite,
            ))
        } else {
            // Where each command is among those shown, by its line.
            let mut next = 0;
            let lines: Rc<[(Line, usize)]> = lines
                .into_iter()
                .map(|line| {
                    let place = next;
                    next += usize::from(matches!(line, Line::Command(_)));
                    (line, place)
                })
                .collect();
            let draw = {
                let lines = lines.clone();
                move |row: usize| match &lines[row] {
                    (Line::Heading(label), _) => heading(label.clone()),
                    (Line::Command(index), place) => command(*index, *place),
                }
            };
            if count >= VIRTUAL_ROWS_FROM {
                let of_heading = t.typography.footnote.line_height_px() + t.space.s1 * 2.0;
                let of_command = t.pointer.control_md;
                let described = t.typography.label.line_height_px()
                    + t.typography.detail.line_height_px()
                    + t.space.s2 * 2.0;
                let total = lines.len();
                list.child(
                    VirtualRows::new(&rows, total, px(of_command), move |row, _, _| draw(row))
                        .kinds(move |row| match &lines[row].0 {
                            Line::Heading(_) => (1, of_heading),
                            Line::Command(index) if commands[*index].description.is_some() => {
                                (2, described)
                            }
                            Line::Command(_) => (0, of_command),
                        })
                        .gap(px(t.space.s1)),
                )
            } else {
                list.children((0..lines.len()).map(draw))
            }
        };
        let list = a11y_flags(
            list,
            NodeFlags {
                busy: self.loading,
                ..NodeFlags::default()
            },
        );

        let control = Input::new(&input)
            .text_start_in(dir)
            .appearance(false)
            .aria_label(self.label.clone())
            .flex_1()
            .min_w_0()
            .px(px(0.0))
            .py(px(0.0))
            .typography(t.typography.body);
        let field = div()
            .id((id.clone(), "field"))
            .role(Role::ComboBox)
            .aria_label(self.label.clone())
            .aria_expanded(true)
            .flex()
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s2))
            .min_h(px(t.pointer.control_md))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .border_b(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .child(
                icon(tokens::Icon::Search)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.text_secondary)),
            )
            .child(control);
        let stepping = |step: Step| {
            let state = state.clone();
            move |cx: &mut App| state.update(cx, |state, cx| state.step(step, cx))
        };
        let (down, up) = (stepping(Step::Next), stepping(Step::Previous));
        let (first, last) = (stepping(Step::First), stepping(Step::Last));
        let mut surface = div()
            .flex()
            .flex_col()
            .w(px(WIDTH))
            .max_w_full()
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.dialog_border))
            .bg(color(c.dialog_background))
            .shadow(shadow(t.shadow.overlay))
            .overflow_hidden()
            .occlude()
            // Ahead of the input's own bindings, while the caret stays where it is.
            .capture_action(move |_: &MoveDown, _, cx| down(cx))
            .capture_action(move |_: &MoveUp, _, cx| up(cx))
            .capture_action(move |_: &MoveHome, _, cx| first(cx))
            .capture_action(move |_: &MoveEnd, _, cx| last(cx))
            .capture_action({
                let on_close = on_close.clone();
                move |_: &Escape, window, cx| {
                    cx.stop_propagation();
                    if let Some(on_close) = &on_close {
                        on_close(&(), window, cx);
                    }
                }
            })
            .capture_action(move |_: &Enter, window, cx| {
                let input = state.read(cx).input.clone();
                if composes(&input, window, cx) {
                    cx.stop_propagation();
                    return;
                }
                let kept = state.read(cx);
                let reached = kept.active().map(|place| kept.shown[place]);
                if let Some(id) = reached.map(|index| kept.commands[index].id.clone()) {
                    choose(&state, &id, window, cx);
                }
            })
            .child(field)
            .child(div().relative().child(list).vertical_scrollbar(&scroll));
        surface.style().refine(&self.style);
        let from_top = window.viewport_size().height * FROM_TOP;
        ModalLayer {
            id: (id, "layer").into(),
            label: self.label,
            focus,
            scrim: div().size_full().bg(color(c.scrim)).into_any_element(),
            on_press_outside: on_close.clone(),
            on_escape: on_close,
        }
        .draw(window, |layer| {
            layer
                .flex()
                .items_start()
                .justify_center()
                .px(px(t.space.s4))
                .pt(from_top)
                .child(surface)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn command(
        id: &'static str,
        group: Option<&'static str>,
        disabled: bool,
    ) -> CommandPaletteItem {
        let item = CommandPaletteItem::new(id, id).disabled(disabled);
        match group {
            Some(group) => item.group(group),
            None => item,
        }
    }

    #[test]
    fn commands_are_grouped_in_the_order_their_groups_were_first_given() {
        let commands = [
            command("new", Some("Files"), false),
            command("deploy", Some("Ops"), false),
            command("help", None, false),
            command("open", Some("Files"), false),
        ];
        assert_eq!(
            group_commands(&commands, &[0, 1, 2, 3]),
            [
                (Some("Files".into()), vec![0, 3]),
                (Some("Ops".into()), vec![1]),
                (None, vec![2]),
            ]
        );
        assert_eq!(group_commands(&commands, &[]), []);
    }

    #[test]
    fn a_command_by_its_name_comes_before_one_by_its_help() {
        // behavior: CommandPalette.ranksCommands
        let rank = |label: &str, help: &str, query: &str| {
            let words: Vec<&str> = query.split(' ').collect();
            command_rank(label, &format!("{label} {help}"), query, &words)
        };
        assert_eq!(rank("issue templates", "", "issue"), Some(0));
        assert_eq!(rank("new issue", "", "issue"), Some(1));
        assert_eq!(rank("reissue invoice", "", "issue"), Some(2));
        assert_eq!(rank("open board", "see every issue", "issue"), Some(3));
        assert_eq!(rank("set color theme", "", "theme set"), Some(1));
        assert_eq!(rank("set color theme", "dark", "dark color"), Some(3));
        assert_eq!(rank("set color theme", "", "set issue"), None);
    }

    #[test]
    fn a_step_goes_round_past_what_cannot_be_chosen() {
        let commands = [
            command("a", None, true),
            command("b", None, false),
            command("c", None, true),
            command("d", None, false),
        ];
        let shown = [0, 1, 2, 3];
        let step = |from, step| step_to(&commands, &shown, from, step);
        assert_eq!(step(None, Step::First), Some(1));
        assert_eq!(step(Some(1), Step::Next), Some(3));
        assert_eq!(step(Some(3), Step::Next), Some(1));
        assert_eq!(step(Some(1), Step::Previous), Some(3));
        assert_eq!(step_to(&commands, &[0, 2], None, Step::Next), None);
    }
}
