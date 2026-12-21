//! Inline citation pills or an expandable list of cited references with title, domain/URL, and
//! optional snippet.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::Chip;
use crate::ChipVariant;
use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::color;
use crate::controls::IconSize;
use crate::controls::icon;
use crate::defaults;
use crate::direction;
use crate::labels;
use crate::palette;
use crate::theme::theme;

/// Visual presentation of [`Sources`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum SourcesVariant {
    #[default]
    Inline,
    List,
}

/// A single cited reference inside [`Sources`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SourceItem {
    pub id: SharedString,
    pub title: SharedString,
    pub url: Option<SharedString>,
    pub domain: Option<SharedString>,
    pub snippet: Option<SharedString>,
}

impl SourceItem {
    pub fn new(id: impl Into<SharedString>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            url: None,
            domain: None,
            snippet: None,
        }
    }

    pub fn url(mut self, url: impl Into<SharedString>) -> Self {
        self.url = Some(url.into());
        self
    }

    pub fn domain(mut self, domain: impl Into<SharedString>) -> Self {
        self.domain = Some(domain.into());
        self
    }

    pub fn snippet(mut self, snippet: impl Into<SharedString>) -> Self {
        self.snippet = Some(snippet.into());
        self
    }
}

type SelectHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Displays inline citation pills or a list of cited references.
#[derive(IntoElement)]
pub struct Sources {
    id: ElementId,
    label: SharedString,
    items: Vec<SourceItem>,
    variant: Option<SourcesVariant>,
    on_select: Option<SelectHandler>,
    style: StyleRefinement,
}

impl Sources {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = SourceItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items: items.into_iter().collect(),
            variant: None,
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn variant(mut self, variant: SourcesVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub fn on_select(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

impl Styled for Sources {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Sources {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);
        let variant = self
            .variant
            .or_else(|| defaults(cx).sources.variant)
            .unwrap_or_default();
        let heading = if self.label.is_empty() {
            lbl.sources
        } else {
            self.label
        };

        let mut root = div()
            .id(self.id.clone())
            .role(Role::List)
            .aria_label(heading.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s2));

        match variant {
            SourcesVariant::Inline => {
                let mut pills = div()
                    .flex()
                    .flex_row_in(dir)
                    .flex_wrap()
                    .items_center()
                    .gap(px(t.space.s1));

                for (index, item) in self.items.into_iter().enumerate() {
                    let pill_label: SharedString =
                        format!("[{}] {}", index + 1, item.domain.unwrap_or(item.title)).into();
                    let on_select = self.on_select.clone();
                    let item_id = item.id;
                    let chip_id =
                        ElementId::NamedInteger(format!("{}-pill", self.id).into(), index as u64);
                    let row_id = ElementId::NamedInteger(
                        format!("{}-pill-item", self.id).into(),
                        index as u64,
                    );
                    let mut chip = Chip::new(chip_id, pill_label).variant(ChipVariant::Standard);
                    if let Some(cb) = on_select {
                        chip = chip.on_click(move |_, window, cx| cb(&item_id, window, cx));
                    }
                    pills = pills.child(div().id(row_id).role(Role::ListItem).child(chip));
                }
                root = root.child(pills);
            }
            SourcesVariant::List => {
                root = root.child(
                    div()
                        .typography(t.typography.label)
                        .text_color(color(c.text_secondary))
                        .child(heading),
                );
                let mut list = div().flex().flex_col().gap(px(t.space.s2));

                for (index, item) in self.items.into_iter().enumerate() {
                    let on_select = self.on_select.clone();
                    let item_id = item.id;
                    let secondary = item.domain.or(item.url);
                    let row_id =
                        ElementId::NamedInteger(format!("{}-row", self.id).into(), index as u64);

                    let row = div()
                        .id(row_id)
                        .role(Role::ListItem)
                        .flex()
                        .flex_row_in(dir)
                        .items_start()
                        .justify_between()
                        .gap(px(t.space.s2))
                        .p(px(t.space.s3))
                        .rounded(px(t.radius.md))
                        .border(px(t.border.width_thin))
                        .border_color(color(c.border_default))
                        .bg(color(c.background_surface))
                        .when_some(on_select, |el, cb| {
                            el.cursor_pointer().on_mouse_down(
                                MouseButton::Left,
                                move |_, window, cx| {
                                    cb(&item_id, window, cx);
                                },
                            )
                        })
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .gap(px(t.space.s1))
                                .child(
                                    div()
                                        .flex()
                                        .flex_row_in(dir)
                                        .items_center()
                                        .gap(px(t.space.s2))
                                        .child(
                                            div()
                                                .typography(t.typography.footnote)
                                                .text_color(color(c.text_secondary))
                                                .child(format!("[{}]", index + 1)),
                                        )
                                        .child(
                                            div()
                                                .typography(t.typography.body_strong)
                                                .text_color(color(c.text_primary))
                                                .child(item.title),
                                        ),
                                )
                                .when_some(secondary, |el, host| {
                                    el.child(
                                        div()
                                            .typography(t.typography.footnote)
                                            .text_color(color(c.text_secondary))
                                            .child(host),
                                    )
                                })
                                .when_some(item.snippet, |el, snippet| {
                                    el.child(
                                        div()
                                            .typography(t.typography.detail)
                                            .text_color(color(c.text_secondary))
                                            .child(snippet),
                                    )
                                }),
                        )
                        .child(
                            icon(tokens::Icon::ExternalLink)
                                .icon_size(IconSize::Sm)
                                .text_color(color(c.text_secondary)),
                        );

                    list = list.child(row);
                }
                root = root.child(list);
            }
        }

        root.style().refine(&self.style);
        root
    }
}
