//! Reorderable list with accessible move-up and move-down controls.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::TypographyExt as _;
use crate::color;
use crate::direction;
use crate::icon;
use crate::icon_button;
use crate::labels;
use crate::palette;
use crate::theme;

/// One item in a [`SortableList`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SortableListItem {
    pub id: SharedString,
    pub label: SharedString,
    pub description: Option<SharedString>,
    pub disabled: bool,
}

impl SortableListItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            description: None,
            disabled: false,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

type ReorderHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

/// Reorderable list of items with per-row move up / move down actions.
#[derive(IntoElement)]
pub struct SortableList {
    id: ElementId,
    label: SharedString,
    items: Vec<SortableListItem>,
    disabled: bool,
    move_up_label: Option<SharedString>,
    move_down_label: Option<SharedString>,
    on_reorder: Option<ReorderHandler>,
    style: StyleRefinement,
}

impl SortableList {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = SortableListItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items: items.into_iter().collect(),
            disabled: false,
            move_up_label: None,
            move_down_label: None,
            on_reorder: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn move_up_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_up_label = Some(label.into());
        self
    }

    pub fn move_down_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_down_label = Some(label.into());
        self
    }

    pub fn on_reorder(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_reorder = Some(Rc::new(handler));
        self
    }
}

impl Styled for SortableList {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn reordered_ids(ids: &[SharedString], from: usize, to: usize) -> Vec<SharedString> {
    let mut next = ids.to_vec();
    if from < next.len() && to < next.len() && from != to {
        let moved = next.remove(from);
        next.insert(to, moved);
    }
    next
}

impl RenderOnce for SortableList {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);

        let up_label = self.move_up_label.unwrap_or(lbl.move_up);
        let down_label = self.move_down_label.unwrap_or(lbl.move_down);
        let ids: Vec<SharedString> = self.items.iter().map(|item| item.id.clone()).collect();
        let len = self.items.len();

        let mut root = div()
            .id(self.id.clone())
            .role(Role::List)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .gap(px(t.space.s2));

        for (index, item) in self.items.into_iter().enumerate() {
            let row_disabled = self.disabled || item.disabled;
            let can_up = !row_disabled && index > 0;
            let can_down = !row_disabled && index + 1 < len;

            let up_id = ElementId::NamedInteger(format!("{}-up", self.id).into(), index as u64);
            let down_id = ElementId::NamedInteger(format!("{}-down", self.id).into(), index as u64);
            let row_id = ElementId::NamedInteger(format!("{}-row", self.id).into(), index as u64);

            let mut up_btn = icon_button(up_id, tokens::Icon::ArrowUp, up_label.clone())
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(!can_up);
            if can_up && let Some(cb) = self.on_reorder.clone() {
                let next_ids = reordered_ids(&ids, index, index - 1);
                up_btn = up_btn.on_click(move |_, window, cx| {
                    cb(&next_ids, window, cx);
                });
            }

            let mut down_btn = icon_button(down_id, tokens::Icon::ArrowDown, down_label.clone())
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(!can_down);
            if can_down && let Some(cb) = self.on_reorder.clone() {
                let next_ids = reordered_ids(&ids, index, index + 1);
                down_btn = down_btn.on_click(move |_, window, cx| {
                    cb(&next_ids, window, cx);
                });
            }

            root = root.child(
                div()
                    .id(row_id)
                    .role(Role::ListItem)
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s3))
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .rounded(px(t.radius.md))
                    .border(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .bg(color(c.background_surface))
                    .child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .items_center()
                            .gap(px(t.space.s2))
                            .child(
                                icon(tokens::Icon::GripVertical)
                                    .icon_size(IconSize::Sm)
                                    .text_color(color(c.text_secondary)),
                            )
                            .child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .child(
                                        div()
                                            .typography(t.typography.body_strong)
                                            .text_color(color(if row_disabled {
                                                c.text_disabled
                                            } else {
                                                c.text_primary
                                            }))
                                            .child(item.label),
                                    )
                                    .when_some(item.description, |el, desc| {
                                        el.child(
                                            div()
                                                .typography(t.typography.footnote)
                                                .text_color(color(c.text_secondary))
                                                .child(desc),
                                        )
                                    }),
                            ),
                    )
                    .child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .items_center()
                            .gap(px(t.space.s1))
                            .child(up_btn)
                            .child(down_btn),
                    ),
            );
        }

        root.style().refine(&self.style);
        root
    }
}
