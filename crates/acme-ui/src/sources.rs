//! Inline citation pills or an expandable list of cited references with title, domain/URL, and
//! optional snippet.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::Chip;
use crate::ChipVariant;
use crate::DirectionalExt as _;
use crate::HoverCard;
use crate::TypographyExt as _;
use crate::a11y::readable;
use crate::base::ext::*;
use crate::color;
use crate::controls::IconSize;
use crate::controls::focus_handle;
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

/// What assistive technology says of a citation: its number, title and domain.
fn citation_name(number: usize, item: &SourceItem) -> SharedString {
    match &item.domain {
        Some(domain) => format!("[{number}] {}, {domain}", item.title).into(),
        None => format!("[{number}] {}", item.title).into(),
    }
}

impl RenderOnce for Sources {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let variant = self
            .variant
            .or_else(|| defaults(cx).sources.variant)
            .unwrap_or_default();
        let heading = if self.label.is_empty() {
            labels(cx).sources
        } else {
            self.label
        };
        let title = || {
            div()
                .typography(t.typography.body_strong)
                .text_color(color(c.text_primary))
        };
        let domain = || {
            div()
                .typography(t.typography.footnote)
                .text_color(color(c.text_secondary))
        };
        let snippet = || {
            div()
                .typography(t.typography.detail)
                .text_color(color(c.text_secondary))
        };
        let id = self.id;
        let part = |part: &str, item: &SourceItem| -> ElementId {
            (id.clone(), format!("{part}-{}", item.id)).into()
        };

        let mut root = div()
            .id(id.clone())
            .role(Role::List)
            .aria_label(heading.clone())
            .flex()
            .flex_col()
            .text_start_in(dir)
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
                    let number = index + 1;
                    let shown = item.domain.as_ref().unwrap_or(&item.title);
                    let chip = Chip::new(part("pill", &item), format!("[{number}] {shown}"))
                        .named(citation_name(number, &item))
                        .variant(ChipVariant::Standard)
                        .when_some(self.on_select.clone(), |chip, on_select| {
                            let id = item.id.clone();
                            chip.on_click(move |_, window, cx| on_select(&id, window, cx))
                        });
                    let entry = div().id(part("item", &item)).role(Role::ListItem);
                    // With neither, the preview would only say the title again.
                    let entry = if item.domain.is_none() && item.snippet.is_none() {
                        entry.child(chip)
                    } else {
                        entry.child(
                            HoverCard::new(part("preview", &item)).trigger(chip).child(
                                div()
                                    .flex()
                                    .flex_col()
                                    .gap(px(t.space.s1))
                                    .text_start_in(dir)
                                    .child(readable(part("title", &item), &item.title, title()))
                                    .children(item.domain.as_ref().map(|text| {
                                        readable(part("domain", &item), text, domain())
                                    }))
                                    .children(item.snippet.as_ref().map(|text| {
                                        readable(part("snippet", &item), text, snippet())
                                    })),
                            ),
                        )
                    };
                    pills = pills.child(entry);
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

                for (index, item) in self.items.into_iter().enumerate() {
                    let number = index + 1;
                    let row_id = part("row", &item);
                    let focus = focus_handle(&row_id, window, cx);
                    let focused = focus.is_focused(window);
                    let name = citation_name(number, &item);
                    let entry = div()
                        .id(part("item", &item))
                        .role(Role::ListItem)
                        .aria_label(name.clone())
                        .when_some(item.snippet.clone(), |entry, snippet| {
                            entry.aria_description(snippet)
                        });
                    let row = div()
                        .id(row_id)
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
                        .when_some(self.on_select.clone(), |row, on_select| {
                            let id = item.id.clone();
                            row.role(Role::Button)
                                .aria_label(name)
                                .track_focus(&focus.tab_index(0).tab_stop(true))
                                .cursor_pointer()
                                .hover(|row| row.bg(color(c.list_row_background_hover)))
                                .active(|row| row.bg(color(c.list_row_background_pressed)))
                                // A click does not move the focus here, as on a button, so
                                // the ring shows only when the keyboard got there.
                                .on_mouse_down(MouseButton::Left, |_, window, _| {
                                    window.prevent_default();
                                })
                                .on_click(move |_, window, cx| on_select(&id, window, cx))
                                .when(focused, |row| row.focus_ring_style(window, cx))
                        })
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .min_w_0()
                                .gap(px(t.space.s1))
                                .child(
                                    div()
                                        .flex()
                                        .flex_row_in(dir)
                                        .items_center()
                                        .gap(px(t.space.s2))
                                        .child(domain().child(format!("[{number}]")))
                                        .child(title().child(item.title)),
                                )
                                .children(item.domain.or(item.url).map(|host| domain().child(host)))
                                .children(item.snippet.map(|text| snippet().child(text))),
                        )
                        .child(
                            icon(tokens::Icon::ExternalLink)
                                .icon_size(IconSize::Sm)
                                .text_color(color(c.text_secondary)),
                        );
                    root = root.child(entry.child(row));
                }
            }
        }

        root.style().refine(&self.style);
        root
    }
}
