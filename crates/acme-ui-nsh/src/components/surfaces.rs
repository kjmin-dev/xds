//! Surfaces, chips, list rows, and disclosure components:
//! [`Card`], [`Chip`], [`ChipBar`], [`ListRow`], [`Accordion`], [`Collapsible`].

use std::cell::RefCell;
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};
use crate::variants::{CardVariant, CardVariantStyle, ChipVariant, ChipVariantStyle};

/// Elevated surface container with optional media header and press handler.
pub struct Card {
    variant: Option<CardVariantStyle>,
    media: Option<AnyElement>,
    children: Vec<AnyElement>,
    selected: bool,
    on_press: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

/// Creates a [`Card`].
pub fn card() -> Card {
    Card {
        variant: None,
        media: None,
        children: Vec::new(),
        selected: false,
        on_press: None,
        style: StyleRefinement::default(),
    }
}

impl Card {
    pub fn variant(mut self, variant: impl Into<CardVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    pub fn media(mut self, media: impl IntoElement) -> Self {
        self.media = Some(media.into_element());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(Card);

impl IntoElement for Card {
    fn into_element(self) -> AnyElement {
        let variant = self
            .variant
            .or_else(|| defaults().card.resolved_variant())
            .unwrap_or(CardVariantStyle::BuiltIn(CardVariant::Standard));
        let t = theme();

        let (bg, border) = match variant {
            CardVariantStyle::BuiltIn(CardVariant::Standard) => (
                token_color(|c| c.background_surface),
                if self.selected {
                    token_color(|c| c.card_border_selected)
                } else {
                    token_color(|c| c.border_default)
                },
            ),
            CardVariantStyle::Custom(custom) => {
                if self.selected {
                    (
                        custom.appearance.selected.background.resolve(),
                        custom.appearance.selected.border_color.resolve(),
                    )
                } else {
                    (
                        custom.appearance.background.resolve(),
                        custom.appearance.border_color.resolve(),
                    )
                }
            }
        };

        let mut box_el = view()
            .flex_col()
            .rounded(px(t.radius.lg))
            .bg(bg)
            .border_1()
            .border_color(border)
            .overflow_hidden();

        if let Some(media) = self.media {
            box_el = box_el.child(media);
        }

        if !self.children.is_empty() {
            box_el = box_el.child(
                view()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .p(px(t.space.s4))
                    .children(self.children),
            );
        }

        if let Some(cb) = self.on_press {
            box_el = box_el
                .hover(|s| s.bg(token_color(|c| c.control_hover)))
                .active(|s| s.bg(token_color(|c| c.control_pressed)))
                .on_press(move || cb());
        }

        apply_style(box_el, self.style).into_element()
    }
}

/// Interactive filter or selection chip.
pub struct Chip {
    variant: Option<ChipVariantStyle>,
    label: SharedString,
    icon_start: Option<tokens::Icon>,
    selected: bool,
    disabled: bool,
    on_press: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Chip {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            variant: None,
            label: label.into(),
            icon_start: None,
            selected: false,
            disabled: false,
            on_press: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn variant(mut self, variant: impl Into<ChipVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    pub const fn icon_start(mut self, icon: tokens::Icon) -> Self {
        self.icon_start = Some(icon);
        self
    }

    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(Chip);

impl IntoElement for Chip {
    fn into_element(self) -> AnyElement {
        let variant = self
            .variant
            .or_else(|| defaults().chip.resolved_variant())
            .unwrap_or(ChipVariantStyle::BuiltIn(ChipVariant::Standard));
        let t = theme();
        let s = sizes();

        let (bg, bg_hover, fg, border) = match variant {
            ChipVariantStyle::BuiltIn(ChipVariant::Standard) => {
                if self.disabled {
                    (
                        token_color(|c| c.chip_disabled_background),
                        token_color(|c| c.chip_disabled_background),
                        token_color(|c| c.chip_disabled_text),
                        token_color(|c| c.border_default),
                    )
                } else if self.selected {
                    (
                        token_color(|c| c.chip_selected_background),
                        token_color(|c| c.chip_selected_background_hover),
                        token_color(|c| c.chip_selected_text),
                        token_color(|c| c.chip_selected_border),
                    )
                } else {
                    (
                        token_color(|c| c.chip_background),
                        token_color(|c| c.chip_background_hover),
                        token_color(|c| c.chip_text),
                        token_color(|c| c.border_control),
                    )
                }
            }
            ChipVariantStyle::Custom(custom) => {
                if self.disabled {
                    (
                        custom.appearance.disabled.background.resolve(),
                        custom.appearance.disabled.background.resolve(),
                        custom.appearance.disabled.foreground.resolve(),
                        custom.appearance.disabled.border_color.resolve(),
                    )
                } else if self.selected {
                    (
                        custom.appearance.selected.background.resolve(),
                        custom.appearance.selected.background_hover.resolve(),
                        custom.appearance.selected.foreground.resolve(),
                        custom.appearance.selected.border_color.resolve(),
                    )
                } else {
                    (
                        custom.appearance.background.resolve(),
                        custom.appearance.hover.background.resolve(),
                        custom.appearance.foreground.resolve(),
                        custom.appearance.border_color.resolve(),
                    )
                }
            }
        };

        let mut btn = nsh_base::button()
            .disabled(self.disabled)
            .selected(self.selected)
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .h(px(s.control_sm))
            .px(px(t.space.s3))
            .rounded(px(t.radius.full))
            .bg(bg)
            .border_1()
            .border_color(border);

        if !self.disabled {
            btn = btn
                .hover(move |st| st.bg(bg_hover))
                .focus_visible(|st| st.border_2().border_color(token_color(|c| c.border_focus)));
        }
        if let Some(ic) = self.icon_start {
            btn = btn.child(icon(ic).icon_size(IconSize::Sm).text_color(fg));
        }
        btn = btn.child(
            text(self.label)
                .typography(t.typography.detail)
                .text_color(fg),
        );
        if let Some(cb) = self.on_press {
            btn = btn.on_press(move |(): &()| {
                if !self.disabled {
                    cb();
                }
            });
        }
        apply_style(btn, self.style).into_element()
    }
}

/// Horizontal wrapping bar of [`Chip`] elements.
pub struct ChipBar {
    label: Option<SharedString>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl ChipBar {
    pub fn new() -> Self {
        Self {
            label: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

impl Default for ChipBar {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(ChipBar);

impl IntoElement for ChipBar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let mut row = view()
            .flex_row()
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s2))
            .role(AccessibilityRole::Group)
            .children(self.children);
        if let Some(lbl) = self.label {
            row = row.label(lbl);
        }
        apply_style(row, self.style).into_element()
    }
}

/// Interactive list row with leading slot, title/description, trailing slot, and optional chevron.
pub struct ListRow {
    title: SharedString,
    description: Option<SharedString>,
    leading: Option<AnyElement>,
    trailing: Option<AnyElement>,
    chevron: bool,
    disabled: bool,
    selected: bool,
    compact: bool,
    on_press: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl ListRow {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            title: title.into(),
            description: None,
            leading: None,
            trailing: None,
            chevron: false,
            disabled: false,
            selected: false,
            compact: false,
            on_press: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn leading(mut self, leading: impl IntoElement) -> Self {
        self.leading = Some(leading.into_element());
        self
    }

    pub fn trailing(mut self, trailing: impl IntoElement) -> Self {
        self.trailing = Some(trailing.into_element());
        self
    }

    pub const fn chevron(mut self, chevron: bool) -> Self {
        self.chevron = chevron;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }

    pub const fn compact(mut self, compact: bool) -> Self {
        self.compact = compact;
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(ListRow);

impl IntoElement for ListRow {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let min_h = if self.compact {
            s.control_sm
        } else {
            s.list_row
        };
        let bg = if self.selected {
            token_color(|c| c.accent_subtle)
        } else {
            AdaptiveColor::TRANSPARENT
        };
        let title_c = if self.disabled {
            token_color(|c| c.text_disabled)
        } else {
            token_color(|c| c.text_primary)
        };

        let mut text_col = view().flex_col().flex_1().gap(px(2.0)).child(
            text(self.title)
                .typography(t.typography.body)
                .text_color(title_c),
        );
        if let Some(desc) = self.description {
            text_col = text_col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        let mut row = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s3))
            .min_h(px(min_h))
            .px(px(t.space.s3))
            .py(px(if self.compact { t.space.s1 } else { t.space.s2 }))
            .rounded(px(t.radius.md))
            .bg(bg);

        if let Some(leading) = self.leading {
            row = row.child(leading);
        }
        row = row.child(text_col);
        if let Some(trailing) = self.trailing {
            row = row.child(trailing);
        }
        if self.chevron {
            row = row.child(
                icon(tokens::Icon::ChevronRight)
                    .icon_size(IconSize::Sm)
                    .directional(true)
                    .text_color(token_color(|c| c.text_tertiary)),
            );
        }

        if let Some(cb) = self.on_press
            && !self.disabled
        {
            row = row
                .hover(|st| st.bg(token_color(|c| c.list_row_background_hover)))
                .active(|st| st.bg(token_color(|c| c.control_pressed)))
                .on_press(move || cb());
        }

        apply_style(row, self.style).into_element()
    }
}

/// One disclosure item inside an [`Accordion`].
pub struct AccordionItem {
    pub value: SharedString,
    pub title: SharedString,
    pub description: Option<SharedString>,
    pub body: AnyElement,
}

impl AccordionItem {
    pub fn new(
        value: impl Into<SharedString>,
        title: impl Into<SharedString>,
        body: impl IntoElement,
    ) -> Self {
        Self {
            value: value.into(),
            title: title.into(),
            description: None,
            body: body.into_element(),
        }
    }

    /// A line under the title, shown whether the item is open or not.
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
}

/// Disclosure list where one or multiple items expand under their headers.
pub struct Accordion {
    items: Vec<AccordionItem>,
    expanded: Vec<SharedString>,
    multiple: bool,
    on_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl Accordion {
    pub fn new(items: impl IntoIterator<Item = AccordionItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            expanded: Vec::new(),
            multiple: false,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn expanded(mut self, expanded: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.expanded = expanded.into_iter().map(Into::into).collect();
        self
    }

    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Accordion);

impl IntoElement for Accordion {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let open_set = signal(self.expanded);
        let multiple = self.multiple;
        let on_change = self.on_change;

        let mut list_box = view()
            .flex_col()
            .w_full()
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(token_color(|c| c.accordion_border))
            .overflow_hidden();

        for (idx, item) in self.items.into_iter().enumerate() {
            let key = item.value.clone();
            let key_toggle = item.value.clone();
            let key_body = item.value.clone();
            let on_change_cb = on_change.clone();
            let initially_open = open_set.with_untracked(|v| v.contains(&item.value));
            let ever_open = signal(initially_open);
            let is_open = move || open_set.with(|v| v.contains(&key));

            let mut section = view().flex_col().w_full();
            if idx > 0 {
                section = section
                    .border_t_1()
                    .border_color(token_color(|c| c.accordion_border));
            }

            let mut words = view().flex_col().flex_1().gap(px(t.space.s0_5)).child(
                text(item.title)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
            if let Some(description) = item.description {
                words = words.child(
                    text(description)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }
            let trigger = nsh_base::button()
                .expanded(move || Some(is_open()))
                .flex_row()
                .items_center()
                .justify_between()
                .w_full()
                .min_h(px(s.list_row))
                .px(px(t.space.s3))
                .py(px(t.space.s2))
                .hover(|st| st.bg(token_color(|c| c.accordion_header_background_hover)))
                .on_press(move |(): &()| {
                    let mut opening = false;
                    let next = open_set.with_untracked(|cur| {
                        let mut v = cur.clone();
                        if let Some(pos) = v.iter().position(|k| k == &key_toggle) {
                            v.remove(pos);
                        } else {
                            opening = true;
                            if multiple {
                                v.push(key_toggle.clone());
                            } else {
                                v = vec![key_toggle.clone()];
                            }
                        }
                        v
                    });
                    if opening && !ever_open.get_untracked() {
                        ever_open.set(true);
                    }
                    open_set.set(next.clone());
                    if let Some(cb) = &on_change_cb {
                        cb(next);
                    }
                })
                .child(words)
                .child(
                    icon(tokens::Icon::ChevronDown)
                        .icon_size(IconSize::Sm)
                        .text_color(token_color(|c| c.text_secondary)),
                );

            let body = Rc::new(RefCell::new(Some(item.body)));
            section = section.child(trigger).child(when(
                move || ever_open.get(),
                move || {
                    let key_body = key_body.clone();
                    view()
                        .px(px(t.space.s3))
                        .pb(px(t.space.s3))
                        .pt(px(t.space.s1))
                        .style_when(
                            move || !open_set.with(|v| v.contains(&key_body)),
                            |st| st.hidden(),
                        )
                        .children(body.borrow_mut().take())
                },
            ));
            list_box = list_box.child(section);
        }

        apply_style(list_box, self.style).into_element()
    }
}

/// Single expandable/collapsible disclosure container.
pub struct Collapsible {
    title: SharedString,
    open: Option<bool>,
    default_open: bool,
    disabled: bool,
    children: Vec<AnyElement>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Collapsible {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            title: title.into(),
            open: None,
            default_open: false,
            disabled: false,
            children: Vec::new(),
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = Some(open);
        self
    }

    pub const fn default_open(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Collapsible);

impl IntoElement for Collapsible {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let initial_open = self.open.unwrap_or(self.default_open);
        let is_open = signal(initial_open);
        let ever_open = signal(initial_open);
        let on_change = self.on_open_change;
        let disabled = self.disabled;

        let trigger = nsh_base::button()
            .disabled(disabled)
            .expanded(move || Some(is_open.get()))
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .min_h(px(s.control_md))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .rounded(px(t.radius.md))
            .hover(|st| st.bg(token_color(|c| c.control_hover)))
            .on_press(move |(): &()| {
                if !disabled {
                    let next = !is_open.get_untracked();
                    if next && !ever_open.get_untracked() {
                        ever_open.set(true);
                    }
                    is_open.set(next);
                    if let Some(cb) = &on_change {
                        cb(next);
                    }
                }
            })
            .child(
                text(self.title)
                    .typography(t.typography.label)
                    .text_color(if disabled {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_primary)
                    }),
            )
            .child(
                icon(tokens::Icon::ChevronDown)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        let body_children = Rc::new(RefCell::new(self.children));
        apply_style(
            view().flex_col().w_full().child(trigger).child(when(
                move || ever_open.get(),
                move || {
                    let children = std::mem::take(&mut *body_children.borrow_mut());
                    view()
                        .flex_col()
                        .px(px(t.space.s3))
                        .py(px(t.space.s2))
                        .style_when(move || !is_open.get(), |st| st.hidden())
                        .children(children)
                },
            )),
            self.style,
        )
        .into_element()
    }
}

/// Semantic tone of a [`StatCard`] delta indicator.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StatCardDeltaTone {
    /// Neutral change indicator.
    #[default]
    Neutral,
    /// Positive change indicator.
    Success,
    /// Negative change indicator.
    Danger,
}

/// Displays a key metric with label, formatted value, optional delta badge, description, and sparkline.
pub struct StatCard {
    label: SharedString,
    value: SharedString,
    delta: Option<SharedString>,
    delta_tone: StatCardDeltaTone,
    description: Option<SharedString>,
    sparkline: Option<Vec<f32>>,
    style: StyleRefinement,
}

impl StatCard {
    pub fn new(label: impl Into<SharedString>, value: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            value: value.into(),
            delta: None,
            delta_tone: StatCardDeltaTone::Neutral,
            description: None,
            sparkline: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn delta(mut self, delta: impl Into<SharedString>) -> Self {
        self.delta = Some(delta.into());
        self
    }

    pub const fn delta_tone(mut self, tone: StatCardDeltaTone) -> Self {
        self.delta_tone = tone;
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn sparkline(mut self, data: impl IntoIterator<Item = f32>) -> Self {
        self.sparkline = Some(data.into_iter().collect());
        self
    }
}

styled_root!(StatCard);

impl IntoElement for StatCard {
    fn into_element(self) -> AnyElement {
        use crate::components::feedback::{Sparkline, SparklineTone, SparklineVariant};

        let t = theme();
        let (delta_bg, delta_fg, spark_tone) = match self.delta_tone {
            StatCardDeltaTone::Neutral => (
                token_color(|c| c.badge_neutral_background),
                token_color(|c| c.badge_neutral_text),
                SparklineTone::Accent,
            ),
            StatCardDeltaTone::Success => (
                token_color(|c| c.badge_success_background),
                token_color(|c| c.badge_success_text),
                SparklineTone::Success,
            ),
            StatCardDeltaTone::Danger => (
                token_color(|c| c.badge_danger_background),
                token_color(|c| c.badge_danger_text),
                SparklineTone::Danger,
            ),
        };

        let spark_label = labels().trend.replace("{name}", &self.label);

        let mut header = view()
            .w_full()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                text(self.label)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        if let Some(delta) = self.delta {
            header = header.child(
                view()
                    .px(px(t.space.s2))
                    .py(px(2.0))
                    .rounded(px(t.radius.full))
                    .bg(delta_bg)
                    .child(
                        text(delta)
                            .typography(t.typography.detail)
                            .text_color(delta_fg),
                    ),
            );
        }

        let mut body = view()
            .w_full()
            .flex_row()
            .items_end()
            .justify_between()
            .gap(px(t.space.s3))
            .child(
                text(self.value)
                    .typography(t.typography.title)
                    .text_color(token_color(|c| c.text_primary)),
            );
        if let Some(data) = self.sparkline {
            body = body.child(
                Sparkline::new(data, spark_label)
                    .variant(SparklineVariant::Line)
                    .tone(spark_tone),
            );
        }

        let mut host = view()
            .flex_col()
            .gap(px(t.space.s2))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .child(header)
            .child(body);

        if let Some(desc) = self.description {
            host = host.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        apply_style(host, self.style).into_element()
    }
}
