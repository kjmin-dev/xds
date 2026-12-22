//! A keyboard-navigable outline with stable node identities.

use acme_tokens::Icon;
use acme_tokens::Typography;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, Context, ElementId, FocusHandle, InteractiveElement as _, IntoElement,
    KeyDownEvent, MouseButton, ParentElement as _, Refineable as _, RenderOnce, Role, ScrollHandle,
    SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};
use std::cell::RefCell;
use std::collections::{HashMap, HashSet};
use std::rc::Rc;
use std::time::{Duration, Instant};

use crate::a11y::{NodeFlags, a11y_disabled, a11y_flags};
use crate::controls::{IconSize, icon};
use crate::direction::{DirectionalExt as _, along_line_key, direction};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};
use crate::virtual_rows::{VIRTUAL_ROWS_FROM, VirtualList, VirtualRows};

type Handler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

#[derive(Clone)]
pub struct TreeNode {
    pub id: SharedString,
    pub label: SharedString,
    pub icon: Option<Icon>,
    pub disabled: bool,
    pub children: Vec<Self>,
}

impl TreeNode {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            icon: None,
            disabled: false,
            children: Vec::new(),
        }
    }
}

#[derive(IntoElement)]
pub struct TreeView {
    id: ElementId,
    label: SharedString,
    nodes: Vec<TreeNode>,
    expanded: Option<Vec<SharedString>>,
    selected: Option<Vec<SharedString>>,
    multiple: bool,
    on_expanded_change: Option<Handler>,
    on_selected_change: Option<Handler>,
    style: StyleRefinement,
}

impl TreeView {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        nodes: Vec<TreeNode>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            nodes,
            expanded: None,
            selected: None,
            multiple: false,
            on_expanded_change: None,
            on_selected_change: None,
            style: StyleRefinement::default(),
        }
    }
    pub fn expanded(mut self, values: Vec<SharedString>) -> Self {
        self.expanded = Some(values);
        self
    }
    pub fn selected(mut self, values: Vec<SharedString>) -> Self {
        self.selected = Some(values);
        self
    }
    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }
    pub fn on_expanded_change(
        mut self,
        f: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_expanded_change = Some(Rc::new(f));
        self
    }
    pub fn on_selected_change(
        mut self,
        f: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_selected_change = Some(Rc::new(f));
        self
    }
}

/// How long after a key the next one still adds to what was typed. The web's typeahead waits as
/// long, so a label is found by the same typing on both.
const TYPEAHEAD_TIMEOUT: Duration = Duration::from_millis(350);

/// The letters typed to find a row, until a pause clears them.
#[derive(Default)]
struct Typeahead {
    keys: String,
    at: Option<Instant>,
}

impl Typeahead {
    /// Whether a key at `now` continues what was typed. Space is then a letter of the label, not
    /// the key that selects.
    fn typing(&self, now: Instant) -> bool {
        !self.keys.is_empty()
            && self
                .at
                .is_some_and(|at| now.duration_since(at) <= TYPEAHEAD_TIMEOUT)
    }

    fn push(&mut self, key: &str, now: Instant) -> &str {
        if !self.typing(now) {
            self.keys.clear();
        }
        self.keys.push_str(&key.to_lowercase());
        self.at = Some(now);
        &self.keys
    }
}

/// The row that `keys` finds, looking from `current` onward and around. One letter, typed once
/// or again and again, moves on to the next row that starts with it; a longer prefix stays on
/// the current row while it still matches. Each row is its label and whether it is disabled.
fn typeahead_match(rows: &[(&str, bool)], current: usize, keys: &str) -> Option<usize> {
    let first = keys.chars().next()?;
    let one_letter = keys.chars().all(|c| c == first);
    let query = if one_letter {
        &keys[..first.len_utf8()]
    } else {
        keys
    };
    (0..rows.len())
        .map(|step| (current + step) % rows.len())
        .filter(|&row| !(one_letter && row == current))
        .find(|&row| {
            let (label, disabled) = rows[row];
            !disabled && label.trim().to_lowercase().starts_with(query)
        })
}

/// The selection once a row is activated, and whether its branch opens or closes with it. A
/// click with Ctrl or Cmd held adds to a multiple selection, or takes away from it, and leaves
/// the branch as it is; a plain click, Enter and Space select that row alone.
fn activated(
    selected: &[SharedString],
    id: &SharedString,
    branch: bool,
    multiple: bool,
    add: bool,
) -> (Vec<SharedString>, bool) {
    if add && multiple {
        (toggled(selected, id), false)
    } else {
        (vec![id.clone()], branch)
    }
}

/// The focus handles of the rows, by the id of their node, kept from frame to frame. A tree
/// that draws only the rows in view makes a handle when a row is first drawn or reached with
/// the keys, and keeps it for as long as the row is drawn or has the focus: under the row's own
/// id, GPUI would drop it, and the focus with it, once the row scrolled out of view.
#[derive(Clone, Default)]
struct Handles(Rc<RefCell<HandlesOf>>);

#[derive(Default)]
struct HandlesOf {
    frame: u64,
    /// Each with the frame it was last asked for in.
    rows: HashMap<SharedString, (FocusHandle, u64)>,
}

impl Handles {
    /// The handle of the row of a node, made if it has none.
    fn of(&self, id: &SharedString, cx: &mut App) -> FocusHandle {
        let mut handles = self.0.borrow_mut();
        let frame = handles.frame;
        let entry = handles
            .rows
            .entry(id.clone())
            .or_insert_with(|| (cx.focus_handle(), frame));
        entry.1 = frame;
        entry.0.clone()
    }

    /// The node whose row has the focus.
    fn focused(&self, window: &Window) -> Option<SharedString> {
        self.0
            .borrow()
            .rows
            .iter()
            .find(|(_, (focus, _))| focus.is_focused(window))
            .map(|(id, _)| id.clone())
    }

    /// A frame starts: the handles no row asked for in the last one go, but for the one with
    /// the focus.
    fn next_frame(&self, window: &Window) {
        let mut handles = self.0.borrow_mut();
        handles.frame += 1;
        let frame = handles.frame;
        handles
            .rows
            .retain(|_, (focus, asked)| *asked + 1 >= frame || focus.is_focused(window));
    }
}

#[derive(Default)]
struct State {
    expanded: Vec<SharedString>,
    selected: Vec<SharedString>,
    focused: Option<SharedString>,
    anchor: Option<SharedString>,
    typeahead: Typeahead,
    scroll: ScrollHandle,
    handles: Handles,
    /// Where the rows of a long tree are, which draws only those in view (`virtual_rows`).
    rows: VirtualList,
    /// Cached sets and flattened rows so unchanged frames skip O(N) rebuilds.
    cached_expanded_keys: Vec<SharedString>,
    cached_expanded_set: Rc<HashSet<SharedString>>,
    cached_selected_keys: Vec<SharedString>,
    cached_selected_set: Rc<HashSet<SharedString>>,
    cached_nodes_fp: u64,
    cached_flat_rows: Rc<[Row]>,
}

/// Tells whether the nodes are those the kept rows were made from. It takes every field a
/// [`Row`] has from its node: one left out would stay as it was first drawn.
fn nodes_fingerprint(nodes: &[TreeNode]) -> u64 {
    use std::hash::{Hash as _, Hasher as _};
    fn hash_slice(nodes: &[TreeNode], hasher: &mut std::collections::hash_map::DefaultHasher) {
        nodes.len().hash(hasher);
        for node in nodes {
            // Taken apart, so that a field added to a node has to be named here too.
            let TreeNode {
                id,
                label,
                icon,
                disabled,
                children,
            } = node;
            id.as_str().hash(hasher);
            label.as_str().hash(hasher);
            icon.map(Icon::name).hash(hasher);
            disabled.hash(hasher);
            hash_slice(children, hasher);
        }
    }
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    hash_slice(nodes, &mut hasher);
    hasher.finish()
}

#[derive(Clone)]
struct Row {
    id: SharedString,
    label: SharedString,
    icon: Option<Icon>,
    disabled: bool,
    branch: bool,
    depth: usize,
    parent: Option<usize>,
    pos: usize,
    count: usize,
}
fn flatten(
    nodes: &[TreeNode],
    expanded: &HashSet<SharedString>,
    parent: Option<usize>,
    rows: &mut Vec<Row>,
) {
    let depth = parent.map_or(1, |index| rows[index].depth + 1);
    for (i, node) in nodes.iter().enumerate() {
        let index = rows.len();
        rows.push(Row {
            id: node.id.clone(),
            label: node.label.clone(),
            icon: node.icon,
            disabled: node.disabled,
            branch: !node.children.is_empty(),
            depth,
            parent,
            pos: i + 1,
            count: nodes.len(),
        });
        if expanded.contains(&node.id) {
            flatten(&node.children, expanded, Some(index), rows);
        }
    }
}

fn toggled(values: &[SharedString], id: &SharedString) -> Vec<SharedString> {
    let mut next = values.to_owned();
    if next.contains(id) {
        next.retain(|v| v != id);
    } else {
        next.push(id.clone());
    }
    next
}

/// Whether two selections hold the same row IDs, in any order.
fn same_selection(a: &[SharedString], b: &[SharedString]) -> bool {
    a.len() == b.len() && a.iter().all(|id| b.contains(id))
}

/// Where a range starts: the last explicitly chosen row while still visible, or `fallback` when
/// there is none or its branch was collapsed.
fn resolve_anchor(
    rows: &[Row],
    anchor: Option<&SharedString>,
    fallback: &SharedString,
) -> SharedString {
    if let Some(id) = anchor
        && rows.iter().any(|row| &row.id == id)
    {
        id.clone()
    } else {
        fallback.clone()
    }
}

/// All non-disabled visible rows between `from` and `to` inclusive, in visible tree order.
fn range_selection(rows: &[Row], from: &SharedString, to: &SharedString) -> Vec<SharedString> {
    let Some(end) = rows.iter().position(|row| &row.id == to) else {
        return Vec::new();
    };
    let start = rows.iter().position(|row| &row.id == from);
    let (first, last) = start.map_or((end, end), |s| (s.min(end), s.max(end)));
    rows[first..=last]
        .iter()
        .filter(|row| !row.disabled)
        .map(|row| row.id.clone())
        .collect()
}

/// All non-disabled visible rows, in visible tree order.
fn all_selectable(rows: &[Row]) -> Vec<SharedString> {
    rows.iter()
        .filter(|row| !row.disabled)
        .map(|row| row.id.clone())
        .collect()
}

struct Actions {
    controlled_expanded: bool,
    controlled_selected: bool,
    multiple: bool,
    expand: Option<Handler>,
    select: Option<Handler>,
}

impl Actions {
    fn expand(
        &self,
        next: Vec<SharedString>,
        state: &mut State,
        window: &mut Window,
        cx: &mut Context<State>,
    ) {
        if let Some(f) = &self.expand {
            f(&next, window, cx);
        }
        if !self.controlled_expanded {
            state.expanded = next;
        }
        cx.notify();
    }
    fn toggle(
        &self,
        id: &SharedString,
        state: &mut State,
        window: &mut Window,
        cx: &mut Context<State>,
    ) {
        self.expand(toggled(&state.expanded, id), state, window, cx);
    }
    fn set_selected(
        &self,
        next: Vec<SharedString>,
        state: &mut State,
        window: &mut Window,
        cx: &mut Context<State>,
    ) {
        if same_selection(&state.selected, &next) {
            return;
        }
        if let Some(f) = &self.select {
            f(&next, window, cx);
        }
        if !self.controlled_selected {
            state.selected = next;
        }
        cx.notify();
    }
    fn activate(
        &self,
        row: &Row,
        add: bool,
        state: &mut State,
        window: &mut Window,
        cx: &mut Context<State>,
    ) {
        let (next, toggle) = activated(&state.selected, &row.id, row.branch, self.multiple, add);
        if let Some(f) = &self.select {
            f(&next, window, cx);
        }
        if !self.controlled_selected {
            state.selected = next;
        }
        if toggle {
            self.toggle(&row.id, state, window, cx);
        }
        cx.notify();
    }
}
impl Styled for TreeView {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
impl RenderOnce for TreeView {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let labels = labels(cx);
        let actions = Rc::new(Actions {
            controlled_expanded: self.expanded.is_some(),
            controlled_selected: self.selected.is_some(),
            multiple: self.multiple,
            expand: self.on_expanded_change,
            select: self.on_selected_change,
        });
        let state = window.use_keyed_state(self.id.clone(), cx, |_, _| State::default());
        let nodes_fp = nodes_fingerprint(&self.nodes);
        let (expanded, selected, rows, handles, list, scroll) = state.update(cx, |state, _| {
            if let Some(values) = self.expanded {
                state.expanded = values;
            }
            if let Some(values) = self.selected {
                state.selected = values;
            }
            let expanded_changed = state.cached_expanded_keys != state.expanded
                || (state.cached_expanded_set.is_empty() && !state.expanded.is_empty());
            if expanded_changed {
                state.cached_expanded_keys.clone_from(&state.expanded);
                state.cached_expanded_set =
                    Rc::new(state.expanded.iter().cloned().collect::<HashSet<_>>());
            }
            if state.cached_selected_keys != state.selected
                || (state.cached_selected_set.is_empty() && !state.selected.is_empty())
            {
                state.cached_selected_keys.clone_from(&state.selected);
                state.cached_selected_set =
                    Rc::new(state.selected.iter().cloned().collect::<HashSet<_>>());
            }
            if expanded_changed
                || state.cached_nodes_fp != nodes_fp
                || (state.cached_flat_rows.is_empty() && !self.nodes.is_empty())
            {
                let mut flat = Vec::new();
                flatten(&self.nodes, &state.cached_expanded_set, None, &mut flat);
                state.cached_nodes_fp = nodes_fp;
                state.cached_flat_rows = Rc::from(flat);
            }
            (
                state.cached_expanded_set.clone(),
                state.cached_selected_set.clone(),
                state.cached_flat_rows.clone(),
                state.handles.clone(),
                state.rows.clone(),
                state.scroll.clone(),
            )
        });
        handles.next_frame(window);
        // A click moves the focus to its row, for the arrow keys; the ring is for the keyboard.
        let keyboard = window.last_input_was_keyboard();
        // A scrolling area clips what it holds, and the focus ring of a row lies outside the
        // row. The area is this much larger on every side, and pulled back by as much, so the
        // ring has room and the rows stay where they were.
        let room = px(t.space.s1);
        let tab_stop = {
            let focused = state.read(cx).focused.as_ref();
            rows.iter()
                .position(|r| !r.disabled && focused == Some(&r.id))
                .or_else(|| rows.iter().position(|r| !r.disabled))
        };
        let draw = {
            let (id, rows, state) = (self.id.clone(), rows.clone(), state.clone());
            let (actions, handles) = (actions.clone(), handles.clone());
            move |i: usize, window: &mut Window, cx: &mut App| -> AnyElement {
                let row = &rows[i];
                let focus = handles.of(&row.id, cx);
                let selected = selected.contains(&row.id);
                let expanded = expanded.contains(&row.id);
                let mut item = div()
                    .id((id.clone(), row.id.clone()))
                    .role(Role::TreeItem)
                    .aria_label(row.label.clone())
                    .aria_level(row.depth)
                    .aria_selected(selected)
                    .aria_position_in_set(row.pos)
                    .aria_size_of_set(row.count)
                    .when(row.branch, |item| item.aria_expanded(expanded))
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .flex_none()
                    .gap(px(t.space.s1))
                    .h(px(t.pointer.list_row_compact))
                    .rounded(px(t.radius.sm))
                    .px(px(t.space.s2))
                    .typography(t.typography.detail)
                    .when(selected, |item| {
                        item.bg(color(c.tree_selected_background))
                            .text_color(color(c.tree_selected_text))
                            .typography(Typography {
                                weight: t.font.weight_semibold,
                                ..t.typography.detail
                            })
                    })
                    .when(row.disabled, |item| item.text_color(color(c.tree_disabled)))
                    .when(keyboard && focus.is_focused(window), |item| {
                        item.focus_ring_style(window, cx)
                    });
                for _ in 1..row.depth {
                    item = item.child(div().w(px(t.space.s4)).flex_none());
                }
                if row.branch {
                    let key = row.id.clone();
                    let actions = actions.clone();
                    item = item.child(
                        div()
                            .id((id.clone(), format!("toggle-{}", row.id)))
                            .role(Role::Button)
                            .aria_label(if expanded {
                                labels.collapse.clone()
                            } else {
                                labels.expand.clone()
                            })
                            .child(
                                icon(if expanded {
                                    Icon::ChevronDown
                                } else if dir.is_rtl() {
                                    Icon::ChevronLeft
                                } else {
                                    Icon::ChevronRight
                                })
                                .icon_size(IconSize::Sm),
                            )
                            .when(!row.disabled, |item| {
                                item.on_click(window.listener_for(
                                    &state,
                                    move |state, _, window, cx| {
                                        cx.stop_propagation();
                                        actions.toggle(&key, state, window, cx);
                                    },
                                ))
                            }),
                    );
                } else {
                    item = item.child(div().w(px(t.pointer.icon_sm)).flex_none());
                }
                item = item
                    .children(row.icon.map(|name| icon(name).icon_size(IconSize::Sm)))
                    .child(row.label.clone());
                if !row.disabled {
                    let actions = actions.clone();
                    let row = row.clone();
                    let rows = rows.clone();
                    let target = focus.clone();
                    item = item
                        .track_focus(&focus.tab_index(0).tab_stop(tab_stop == Some(i)))
                        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                        .on_click(window.listener_for(
                            &state,
                            move |state, event: &gpui_kit::ClickEvent, window, cx| {
                                let mods = event.modifiers();
                                let shift = mods.shift && !mods.control && !mods.platform;
                                let add = mods.control || mods.platform;
                                let prev_focused =
                                    state.focused.clone().unwrap_or_else(|| row.id.clone());
                                state.focused = Some(row.id.clone());
                                target.focus(window, cx);
                                if shift && actions.multiple {
                                    let anchor =
                                        resolve_anchor(&rows, state.anchor.as_ref(), &prev_focused);
                                    state.anchor = Some(anchor.clone());
                                    actions.set_selected(
                                        range_selection(&rows, &anchor, &row.id),
                                        state,
                                        window,
                                        cx,
                                    );
                                } else {
                                    state.anchor = Some(row.id.clone());
                                    actions.activate(&row, add, state, window, cx);
                                }
                            },
                        ));
                }
                a11y_disabled(item, row.disabled).into_any_element()
            }
        };
        let list_frame = div()
            .id((self.id.clone(), "rows"))
            .flex()
            .flex_col()
            .flex_auto()
            .min_h_0()
            .p(room)
            .overflow_y_scroll()
            .track_scroll(&scroll);
        // A long tree draws the rows in view (`virtual_rows`), and the row the Tab key stops
        // at, which is also the row with the focus: it takes the keys wherever the tree is
        // scrolled.
        let long = rows.len() >= VIRTUAL_ROWS_FROM;
        let list_frame = if long {
            list_frame.child(
                VirtualRows::new(&list, rows.len(), px(t.pointer.list_row_compact), draw)
                    .pinned(tab_stop),
            )
        } else {
            list_frame.children(
                (0..rows.len())
                    .map(|i| draw(i, window, cx))
                    .collect::<Vec<_>>(),
            )
        };
        let mut root = div()
            .id(self.id)
            .role(Role::Tree)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .relative()
            .min_h_0()
            .bg(color(c.tree_background))
            .text_color(color(c.tree_text))
            .child(
                // The frame holds the scrollbar, which would scroll away with the rows if it
                // were inside the area.
                div()
                    .relative()
                    .flex()
                    .flex_col()
                    .flex_auto()
                    .min_h_0()
                    .m(-room)
                    .child(list_frame)
                    .vertical_scrollbar(&scroll),
            )
            .on_key_down(window.listener_for(
                &state,
                move |state, event: &KeyDownEvent, window, cx| {
                    let Some(i) = handles
                        .focused(window)
                        .and_then(|id| rows.iter().position(|r| r.id == id))
                    else {
                        return;
                    };
                    let row = &rows[i];
                    let k = &event.keystroke;
                    let expanded = state.expanded.contains(&row.id);
                    if (k.modifiers.control || k.modifiers.platform)
                        && !k.modifiers.alt
                        && k.key.eq_ignore_ascii_case("a")
                    {
                        if actions.multiple {
                            actions.set_selected(all_selectable(&rows), state, window, cx);
                            cx.stop_propagation();
                        }
                        return;
                    }
                    if k.modifiers.alt || k.modifiers.control || k.modifiers.platform {
                        return;
                    }
                    let key = along_line_key(&k.key, dir);
                    let range_key = k.modifiers.shift
                        && actions.multiple
                        && matches!(key, "down" | "up" | "home" | "end");
                    let next = match key {
                        "down" => ((i + 1)..rows.len()).find(|&j| !rows[j].disabled),
                        "up" => (0..i).rev().find(|&j| !rows[j].disabled),
                        "home" => rows.iter().position(|r| !r.disabled),
                        "end" => rows.iter().rposition(|r| !r.disabled),
                        "left" if row.branch && expanded => {
                            actions.toggle(&row.id, state, window, cx);
                            None
                        }
                        // A disabled row takes no focus, so the way out of its children is
                        // the closest ancestor that does.
                        "left" => std::iter::successors(row.parent, |&above| rows[above].parent)
                            .find(|&above| !rows[above].disabled),
                        "right" if row.branch && !expanded => {
                            actions.toggle(&row.id, state, window, cx);
                            None
                        }
                        "right" => rows
                            .iter()
                            .enumerate()
                            .skip(i + 1)
                            .find(|(_, r)| r.parent == Some(i) && !r.disabled)
                            .map(|(i, _)| i),
                        "enter" => {
                            state.anchor = Some(row.id.clone());
                            actions.activate(row, false, state, window, cx);
                            None
                        }
                        "space" if !state.typeahead.typing(Instant::now()) => {
                            state.anchor = Some(row.id.clone());
                            actions.activate(row, false, state, window, cx);
                            None
                        }
                        _ => {
                            let ch = k.key_char.as_deref().unwrap_or(match k.key.as_str() {
                                "space" => " ",
                                key => key,
                            });
                            if ch.chars().count() != 1 {
                                return;
                            }
                            if ch == "*" {
                                // The branches beside this row open together, as one change.
                                let mut next = state.expanded.clone();
                                next.extend(
                                    rows.iter()
                                        .filter(|r| {
                                            r.parent == row.parent
                                                && r.branch
                                                && !r.disabled
                                                && !state.expanded.contains(&r.id)
                                        })
                                        .map(|r| r.id.clone()),
                                );
                                if next.len() > state.expanded.len() {
                                    actions.expand(next, state, window, cx);
                                }
                                None
                            } else {
                                let keys = state.typeahead.push(ch, Instant::now());
                                let labels: Vec<_> = rows
                                    .iter()
                                    .map(|r| (r.label.as_ref(), r.disabled))
                                    .collect();
                                typeahead_match(&labels, i, keys)
                            }
                        }
                    };
                    if range_key {
                        let anchor = resolve_anchor(&rows, state.anchor.as_ref(), &row.id);
                        state.anchor = Some(anchor.clone());
                        let target_id = next.map_or(&row.id, |j| &rows[j].id);
                        actions.set_selected(
                            range_selection(&rows, &anchor, target_id),
                            state,
                            window,
                            cx,
                        );
                    }
                    if let Some(j) = next {
                        state.focused = Some(rows[j].id.clone());
                        if long {
                            state.rows.reveal(j, &state.scroll, room);
                        } else {
                            state.scroll.scroll_to_item(j);
                        }
                        // The row may not be drawn yet: its handle is made here, and the
                        // frame that follows draws the row it scrolled to.
                        handles.of(&rows[j].id, cx).focus(window, cx);
                        cx.notify();
                    }
                    cx.stop_propagation();
                },
            ));
        root.style().refine(&self.style);
        a11y_flags(
            root,
            NodeFlags {
                multiselectable: self.multiple,
                ..NodeFlags::default()
            },
        )
    }
}

#[cfg(test)]
mod tests {
    use std::time::{Duration, Instant};

    use acme_tokens::Icon;
    use gpui_kit::SharedString;

    use super::{
        Row, TYPEAHEAD_TIMEOUT, TreeNode, Typeahead, activated, all_selectable, nodes_fingerprint,
        range_selection, resolve_anchor, same_selection, typeahead_match,
    };

    #[test]
    fn a_change_of_anything_a_row_draws_makes_the_rows_again() {
        let tree = |change: fn(&mut TreeNode)| {
            let mut child = TreeNode::new("notes", "Notes");
            child.icon = Some(Icon::House);
            change(&mut child);
            let mut root = TreeNode::new("files", "Files");
            root.children = vec![child];
            nodes_fingerprint(&[root])
        };
        let kept = tree(|_| {});
        assert_eq!(tree(|_| {}), kept);
        let changes: [fn(&mut TreeNode); 6] = [
            |node| node.id = "note".into(),
            |node| node.label = "Note".into(),
            |node| node.icon = Some(Icon::Folder),
            |node| node.icon = None,
            |node| node.disabled = true,
            |node| node.children = vec![TreeNode::new("today", "Today")],
        ];
        for (index, change) in changes.into_iter().enumerate() {
            assert_ne!(tree(change), kept, "change {index}");
        }
    }

    const FILES: [(&str, bool); 4] = [
        ("Readme", false),
        ("Release", false),
        ("Roadmap", true),
        ("Sources", false),
    ];

    #[test]
    fn a_longer_prefix_stays_on_the_row_it_still_matches() {
        assert_eq!(typeahead_match(&FILES, 0, "re"), Some(0));
        assert_eq!(typeahead_match(&FILES, 0, "rel"), Some(1));
        assert_eq!(typeahead_match(&FILES, 1, "rea"), Some(0));
        assert_eq!(typeahead_match(&FILES, 0, "rx"), None);
    }

    #[test]
    fn one_letter_moves_on_and_repeating_it_cycles() {
        assert_eq!(typeahead_match(&FILES, 0, "r"), Some(1));
        assert_eq!(typeahead_match(&FILES, 0, "rr"), Some(1));
        // Roadmap is disabled, so the search goes around to Readme.
        assert_eq!(typeahead_match(&FILES, 1, "rrr"), Some(0));
        assert_eq!(typeahead_match(&FILES, 3, "s"), None);
        assert_eq!(typeahead_match(&FILES, 0, "s"), Some(3));
    }

    #[test]
    fn typing_ignores_case_and_the_space_around_a_label() {
        assert_eq!(typeahead_match(&[("  Notes ", false)], 0, "no"), Some(0));
        assert_eq!(typeahead_match(&[], 0, "a"), None);
        assert_eq!(typeahead_match(&FILES, 0, ""), None);
    }

    #[test]
    fn a_pause_starts_the_typing_over() {
        let start = Instant::now();
        let mut typed = Typeahead::default();
        assert!(!typed.typing(start));
        assert_eq!(typed.push("R", start), "r");
        let soon = start + TYPEAHEAD_TIMEOUT;
        assert!(typed.typing(soon));
        assert_eq!(typed.push("e", soon), "re");
        let late = soon + TYPEAHEAD_TIMEOUT + Duration::from_millis(1);
        assert!(!typed.typing(late));
        assert_eq!(typed.push("s", late), "s");
        assert_eq!(TYPEAHEAD_TIMEOUT, Duration::from_millis(350));
    }

    #[test]
    fn activating_a_row_selects_it_alone_and_toggles_its_branch() {
        let ids = |values: &[&'static str]| -> Vec<SharedString> {
            values.iter().copied().map(SharedString::from).collect()
        };
        let chosen = ids(&["a", "b"]);
        let branch = SharedString::from("b");
        let leaf = SharedString::from("c");
        // Enter, Space and a plain click, in a single and in a multiple selection.
        for multiple in [false, true] {
            assert_eq!(
                activated(&chosen, &branch, true, multiple, false),
                (ids(&["b"]), true)
            );
            assert_eq!(
                activated(&chosen, &leaf, false, multiple, false),
                (ids(&["c"]), false)
            );
        }
        // Ctrl or Cmd with a click changes one row of a multiple selection and no branch.
        assert_eq!(
            activated(&chosen, &branch, true, true, true),
            (ids(&["a"]), false)
        );
        assert_eq!(
            activated(&chosen, &leaf, false, true, true),
            (ids(&["a", "b", "c"]), false)
        );
        assert_eq!(
            activated(&chosen, &branch, true, false, true),
            (ids(&["b"]), true)
        );
    }

    #[test]
    fn range_and_select_all_skip_disabled_rows_and_preserve_order() {
        let mk = |id: &'static str, disabled: bool| Row {
            id: SharedString::from(id),
            label: SharedString::from(id),
            icon: None,
            disabled,
            branch: false,
            depth: 1,
            parent: None,
            pos: 1,
            count: 5,
        };
        let rows = vec![
            mk("src", false),
            mk("app", false),
            mk("lock", true),
            mk("readme", false),
            mk("docs", false),
        ];
        let ids = |values: &[&'static str]| -> Vec<SharedString> {
            values.iter().copied().map(SharedString::from).collect()
        };
        assert_eq!(
            range_selection(
                &rows,
                &SharedString::from("src"),
                &SharedString::from("docs")
            ),
            ids(&["src", "app", "readme", "docs"])
        );
        assert_eq!(
            range_selection(
                &rows,
                &SharedString::from("docs"),
                &SharedString::from("app")
            ),
            ids(&["app", "readme", "docs"])
        );
        assert_eq!(
            all_selectable(&rows),
            ids(&["src", "app", "readme", "docs"])
        );
        assert_eq!(
            resolve_anchor(
                &rows,
                Some(&SharedString::from("hidden")),
                &SharedString::from("src")
            ),
            SharedString::from("src")
        );
        assert_eq!(
            resolve_anchor(
                &rows,
                Some(&SharedString::from("app")),
                &SharedString::from("src")
            ),
            SharedString::from("app")
        );
        assert!(same_selection(&ids(&["a", "b"]), &ids(&["b", "a"])));
        assert!(!same_selection(&ids(&["a"]), &ids(&["a", "b"])));
    }
}
