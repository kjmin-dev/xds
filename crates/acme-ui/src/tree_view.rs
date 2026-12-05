//! A keyboard-navigable outline with stable node identities.

use acme_tokens::Icon;
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, Context, ElementId, FocusHandle, InteractiveElement as _, IntoElement, KeyDownEvent,
    MouseButton, ParentElement as _, Refineable as _, RenderOnce, Role, ScrollHandle, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};
use std::rc::Rc;
use std::time::{Duration, Instant};

use crate::a11y::{NodeFlags, a11y_disabled, a11y_flags};
use crate::controls::{IconSize, focus_handle, icon};
use crate::direction::{DirectionalExt as _, along_line_key, direction};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};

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

#[derive(Default)]
struct State {
    expanded: Vec<SharedString>,
    selected: Vec<SharedString>,
    focused: Option<SharedString>,
    prefix: String,
    typed_at: Option<Instant>,
    scroll: ScrollHandle,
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
    focus: FocusHandle,
}
fn flatten(
    nodes: &[TreeNode],
    expanded: &[SharedString],
    parent: Option<usize>,
    root: &ElementId,
    window: &mut Window,
    cx: &mut App,
    rows: &mut Vec<Row>,
) {
    let depth = parent.map_or(1, |index| rows[index].depth + 1);
    for (i, node) in nodes.iter().enumerate() {
        let index = rows.len();
        let id: ElementId = (root.clone(), node.id.clone()).into();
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
            focus: focus_handle(&id, window, cx),
        });
        if expanded.contains(&node.id) {
            flatten(
                &node.children,
                expanded,
                Some(index),
                root,
                window,
                cx,
                rows,
            );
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

struct Actions {
    controlled_expanded: bool,
    controlled_selected: bool,
    multiple: bool,
    expand: Option<Handler>,
    select: Option<Handler>,
}

impl Actions {
    fn toggle(
        &self,
        id: &SharedString,
        state: &mut State,
        window: &mut Window,
        cx: &mut Context<State>,
    ) {
        let next = toggled(&state.expanded, id);
        if let Some(f) = &self.expand {
            f(&next, window, cx);
        }
        if !self.controlled_expanded {
            state.expanded = next;
        }
        cx.notify();
    }
    fn select(
        &self,
        id: &SharedString,
        add: bool,
        state: &mut State,
        window: &mut Window,
        cx: &mut Context<State>,
    ) {
        let next = if add && self.multiple {
            toggled(&state.selected, id)
        } else {
            vec![id.clone()]
        };
        if let Some(f) = &self.select {
            f(&next, window, cx);
        }
        if !self.controlled_selected {
            state.selected = next;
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
        state.update(cx, |state, _| {
            if let Some(values) = self.expanded {
                state.expanded = values;
            }
            if let Some(values) = self.selected {
                state.selected = values;
            }
        });
        let mut rows = Vec::new();
        flatten(
            &self.nodes,
            &state.read(cx).expanded.clone(),
            None,
            &self.id,
            window,
            cx,
            &mut rows,
        );
        let rows = Rc::new(rows);
        let scroll = state.read(cx).scroll.clone();
        let tab_stop = rows
            .iter()
            .position(|r| !r.disabled && state.read(cx).focused.as_ref() == Some(&r.id))
            .or_else(|| rows.iter().position(|r| !r.disabled));
        let mut list = div()
            .id((self.id.clone(), "rows"))
            .flex()
            .flex_col()
            .flex_auto()
            .min_h_0()
            .overflow_y_scroll()
            .track_scroll(&scroll);
        for (i, row) in rows.iter().enumerate() {
            let selected = state.read(cx).selected.contains(&row.id);
            let expanded = state.read(cx).expanded.contains(&row.id);
            let mut item = div()
                .id((self.id.clone(), row.id.clone()))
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
                })
                .when(row.disabled, |item| item.text_color(color(c.tree_disabled)))
                .when(row.focus.is_focused(window), |item| {
                    item.border(px(t.focus.width))
                        .border_color(color(c.tree_border))
                });
            for _ in 1..row.depth {
                item = item.child(div().w(px(t.space.s4)).flex_none());
            }
            if row.branch {
                let key = row.id.clone();
                let actions = actions.clone();
                item = item.child(
                    div()
                        .id((self.id.clone(), format!("toggle-{}", row.id)))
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
                let focus = row.focus.clone();
                item = item
                    .track_focus(&focus.tab_index(0).tab_stop(tab_stop == Some(i)))
                    .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                    .on_click(window.listener_for(
                        &state,
                        move |state, event: &gpui_kit::ClickEvent, window, cx| {
                            state.focused = Some(row.id.clone());
                            row.focus.focus(window, cx);
                            actions.select(
                                &row.id,
                                event.modifiers().control || event.modifiers().platform,
                                state,
                                window,
                                cx,
                            );
                            if row.branch {
                                actions.toggle(&row.id, state, window, cx);
                            }
                        },
                    ));
            }
            list = list.child(a11y_disabled(item, row.disabled));
        }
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
            .child(list)
            .vertical_scrollbar(&scroll)
            .on_key_down(window.listener_for(
                &state,
                move |state, event: &KeyDownEvent, window, cx| {
                    let Some(i) = rows.iter().position(|r| r.focus.is_focused(window)) else {
                        return;
                    };
                    let row = &rows[i];
                    let k = &event.keystroke;
                    let expanded = state.expanded.contains(&row.id);
                    if k.modifiers.alt || k.modifiers.control || k.modifiers.platform {
                        return;
                    }
                    let next = match along_line_key(&k.key, dir) {
                        "down" => ((i + 1)..rows.len()).find(|&j| !rows[j].disabled),
                        "up" => (0..i).rev().find(|&j| !rows[j].disabled),
                        "home" => rows.iter().position(|r| !r.disabled),
                        "end" => rows.iter().rposition(|r| !r.disabled),
                        "left" if row.branch && expanded => {
                            actions.toggle(&row.id, state, window, cx);
                            None
                        }
                        "left" => row.parent,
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
                        "enter" | "space" => {
                            actions.select(&row.id, true, state, window, cx);
                            None
                        }
                        _ => {
                            let ch = k.key_char.as_deref().unwrap_or(&k.key);
                            if ch.chars().count() != 1 {
                                return;
                            }
                            let now = Instant::now();
                            if state.typed_at.is_none_or(|at| {
                                now.duration_since(at) > Duration::from_millis(500)
                            }) {
                                state.prefix.clear();
                            }
                            state.prefix.push_str(&ch.to_lowercase());
                            state.typed_at = Some(now);
                            (1..=rows.len())
                                .map(|step| (i + step) % rows.len())
                                .find(|&j| {
                                    !rows[j].disabled
                                        && rows[j].label.to_lowercase().starts_with(&state.prefix)
                                })
                        }
                    };
                    if let Some(j) = next {
                        state.focused = Some(rows[j].id.clone());
                        state.scroll.scroll_to_item(j);
                        rows[j].focus.focus(window, cx);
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
