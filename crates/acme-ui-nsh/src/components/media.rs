//! Icons, avatars, thumbnails, media cards, skeletons, and carousels:
//! [`Icon`], [`Avatar`], [`AvatarStack`], [`Thumbnail`], [`MediaCard`], [`Skeleton`], [`Carousel`].

use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::{ImageSrc, StyleRefinement};
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::typography::{TextTone, TextVariant, text};
use crate::defaults::defaults;
use crate::direction::direction;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};

/// Size token for [`Icon`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum IconSize {
    Xs,
    Sm,
    #[default]
    Md,
    Lg,
    Xl,
}

impl IconSize {
    #[must_use]
    pub fn pixels(self) -> f32 {
        let s = sizes();
        match self {
            Self::Xs => s.icon_xs,
            Self::Sm => s.icon_sm,
            Self::Md => s.icon_md,
            Self::Lg => s.icon_lg,
            Self::Xl => s.icon_xl,
        }
    }
}

thread_local! {
    /// The image source of each icon drawn so far, by its markup.
    static SOURCES: RefCell<HashMap<&'static str, ImageSrc>> = RefCell::new(HashMap::new());
}

/// An icon's markup as what `svg` draws. NSH takes inline markup as a `data:` URI, which is
/// the image's key in its caches: a string given as it is would be read as a path, and draw
/// nothing. Encoded once for each icon, since a table draws the same few hundreds of times.
fn source(markup: &'static str) -> ImageSrc {
    SOURCES.with_borrow_mut(|sources| {
        sources
            .entry(markup)
            .or_insert_with(|| ImageSrc::svg_markup(markup))
            .clone()
    })
}

/// Inline SVG icon rendered via `nsh_core::prelude::svg` from `acme_tokens::Icon::svg()`.
pub struct Icon {
    name: tokens::Icon,
    size: Option<IconSize>,
    color: Option<AdaptiveColor>,
    filled: bool,
    label: Option<SharedString>,
    directional: bool,
    rotate: f32,
    style: StyleRefinement,
}

/// Creates a stroked [`Icon`].
pub fn icon(name: tokens::Icon) -> Icon {
    Icon {
        name,
        size: None,
        color: None,
        filled: false,
        label: None,
        directional: false,
        rotate: 0.0,
        style: StyleRefinement::default(),
    }
}

/// Creates a filled [`Icon`].
pub fn icon_filled(name: tokens::Icon) -> Icon {
    Icon {
        name,
        size: None,
        color: None,
        filled: true,
        label: None,
        directional: false,
        rotate: 0.0,
        style: StyleRefinement::default(),
    }
}

impl Icon {
    pub const fn icon_size(mut self, size: IconSize) -> Self {
        self.size = Some(size);
        self
    }

    pub fn color(mut self, color: impl Into<AdaptiveColor>) -> Self {
        self.color = Some(color.into());
        self
    }

    pub const fn filled(mut self, filled: bool) -> Self {
        self.filled = filled;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn directional(mut self, directional: bool) -> Self {
        self.directional = directional;
        self
    }

    pub const fn rotate(mut self, degrees: f32) -> Self {
        self.rotate = degrees;
        self
    }
}

styled_root!(Icon);

impl IntoElement for Icon {
    fn into_element(self) -> AnyElement {
        let sz = self
            .size
            .or_else(|| defaults().icon.size)
            .unwrap_or_default();
        let dim = sz.pixels();
        let markup = if self.filled {
            self.name.filled_svg()
        } else {
            self.name.svg()
        };
        let mut graphic = svg(source(markup)).size(px(dim));
        if self.rotate != 0.0 {
            graphic = graphic.rotate(deg(self.rotate));
        }
        if self.directional && direction().is_rtl() {
            graphic = graphic.scale_x(-1.0);
        }
        let mut host = view()
            .size(px(dim))
            .items_center()
            .justify_center()
            // SVG `currentColor` falls back to black in nsh-core when no ancestor sets a text
            // color (including TSX pages, where ViewStyle has no `color`). Defaulting to the
            // adaptive primary text token before `apply_style` keeps standalone icons visible
            // in dark mode while letting `.color(...)` or `.text_color(...)` override it.
            .text_color(
                self.color
                    .unwrap_or_else(|| token_color(|c| c.text_primary)),
            )
            .child(graphic);
        if let Some(lbl) = self.label {
            host = host.role(AccessibilityRole::Image).label(lbl);
        }
        apply_style(host, self.style).into_element()
    }
}

/// Computes up to two uppercase initials from a person's display name.
#[must_use]
pub fn initials(name: &str) -> String {
    let mut out = String::new();
    for word in name.split_whitespace().take(2) {
        if let Some(ch) = word.chars().next() {
            for upper in ch.to_uppercase() {
                out.push(upper);
            }
        }
    }
    if out.is_empty() { "?".to_owned() } else { out }
}

/// Size token for [`Avatar`] and [`AvatarStack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum AvatarSize {
    Sm,
    #[default]
    Md,
    Lg,
}

impl AvatarSize {
    #[must_use]
    pub fn pixels(self) -> f32 {
        let s = sizes();
        match self {
            Self::Sm => s.avatar_sm,
            Self::Md => s.avatar_md,
            Self::Lg => s.avatar_lg,
        }
    }
}

/// Circular user avatar showing an image or initials fallback.
pub struct Avatar {
    name: SharedString,
    src: Option<SharedString>,
    size: Option<AvatarSize>,
    style: StyleRefinement,
}

impl Avatar {
    pub fn new(name: impl Into<SharedString>) -> Self {
        Self {
            name: name.into(),
            src: None,
            size: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn src(mut self, src: impl Into<SharedString>) -> Self {
        self.src = Some(src.into());
        self
    }

    pub const fn avatar_size(mut self, size: AvatarSize) -> Self {
        self.size = Some(size);
        self
    }
}

styled_root!(Avatar);

impl IntoElement for Avatar {
    fn into_element(self) -> AnyElement {
        let sz = self
            .size
            .or_else(|| defaults().avatar.size)
            .unwrap_or_default();
        let dim = sz.pixels();
        let t = theme();
        let fallback_text = SharedString::from(initials(self.name.as_str()));

        let mut circle = view()
            .size(px(dim))
            .rounded(px(t.radius.full))
            .overflow_hidden()
            .items_center()
            .justify_center()
            .bg(token_color(|c| c.avatar_background))
            .border_1()
            .border_color(token_color(|c| c.avatar_ring))
            .role(AccessibilityRole::Image)
            .label(self.name);

        if let Some(src) = self.src {
            circle = circle.child(image(ImageSrc::from(src)).size(px(dim)));
        } else {
            circle = circle.child(
                nsh_core::prelude::text(fallback_text)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.avatar_text)),
            );
        }
        apply_style(circle, self.style).into_element()
    }
}

/// A person entry for [`AvatarStack`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct Person {
    pub name: SharedString,
    pub src: Option<SharedString>,
}

impl Person {
    pub fn new(name: impl Into<SharedString>) -> Self {
        Self {
            name: name.into(),
            src: None,
        }
    }

    pub fn src(mut self, src: impl Into<SharedString>) -> Self {
        self.src = Some(src.into());
        self
    }
}

/// Overlapping row of [`Avatar`]s with an overflow `+N` pill.
pub struct AvatarStack {
    people: Vec<Person>,
    max: usize,
    avatar_size: Option<AvatarSize>,
    label: Option<SharedString>,
    style: StyleRefinement,
}

impl AvatarStack {
    pub fn new(people: impl IntoIterator<Item = Person>) -> Self {
        Self {
            people: people.into_iter().collect(),
            max: 4,
            avatar_size: None,
            label: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn max(mut self, max: usize) -> Self {
        self.max = max;
        self
    }

    pub const fn avatar_size(mut self, size: AvatarSize) -> Self {
        self.avatar_size = Some(size);
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

styled_root!(AvatarStack);

impl IntoElement for AvatarStack {
    fn into_element(self) -> AnyElement {
        let sz = self
            .avatar_size
            .or_else(|| defaults().avatar_stack.size)
            .unwrap_or_default();
        let dim = sz.pixels();
        let t = theme();
        let total = self.people.len();
        let shown = total.min(self.max);
        let overflow = total.saturating_sub(shown);

        let mut row = view().flex_row().items_center();
        if let Some(lbl) = self.label {
            row = row.role(AccessibilityRole::Group).label(lbl);
        }
        for (idx, person) in self.people.into_iter().take(shown).enumerate() {
            let mut av = Avatar::new(person.name).avatar_size(sz);
            if let Some(src) = person.src {
                av = av.src(src);
            }
            if idx > 0 {
                av = av.ml(px(-dim * 0.25));
            }
            row = row.child(av);
        }
        if overflow > 0 {
            row = row.child(
                view()
                    .ml(px(-dim * 0.25))
                    .size(px(dim))
                    .rounded(px(t.radius.full))
                    .items_center()
                    .justify_center()
                    .bg(token_color(|c| c.control_default))
                    .border_1()
                    .border_color(token_color(|c| c.background_base))
                    .child(
                        nsh_core::prelude::text(SharedString::from(format!("+{overflow}")))
                            .typography(t.typography.footnote)
                            .text_color(token_color(|c| c.text_secondary)),
                    ),
            );
        }
        apply_style(row, self.style).into_element()
    }
}

/// Aspect ratio for [`Thumbnail`] and [`MediaCard`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ThumbnailRatio {
    #[default]
    Wide,
    Square,
    Portrait,
}

impl ThumbnailRatio {
    #[must_use]
    pub const fn aspect(self) -> f32 {
        match self {
            Self::Wide => 16.0 / 9.0,
            Self::Square => 1.0,
            Self::Portrait => 3.0 / 4.0,
        }
    }
}

/// Aspect-ratio media frame with optional overlay badge and playback progress bar.
pub struct Thumbnail {
    src: Option<SharedString>,
    alt: SharedString,
    ratio: Option<ThumbnailRatio>,
    badge: Option<SharedString>,
    progress: Option<f32>,
    style: StyleRefinement,
}

impl Thumbnail {
    pub fn new(alt: impl Into<SharedString>) -> Self {
        Self {
            src: None,
            alt: alt.into(),
            ratio: None,
            badge: None,
            progress: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn src(mut self, src: impl Into<SharedString>) -> Self {
        self.src = Some(src.into());
        self
    }

    pub const fn ratio(mut self, ratio: ThumbnailRatio) -> Self {
        self.ratio = Some(ratio);
        self
    }

    pub fn badge(mut self, badge: impl Into<SharedString>) -> Self {
        self.badge = Some(badge.into());
        self
    }

    pub const fn progress(mut self, progress: f32) -> Self {
        self.progress = Some(progress);
        self
    }
}

styled_root!(Thumbnail);

impl IntoElement for Thumbnail {
    fn into_element(self) -> AnyElement {
        let ratio = self
            .ratio
            .or_else(|| defaults().thumbnail.ratio)
            .unwrap_or_default();
        let t = theme();
        let mut frame = view()
            .relative()
            .aspect_ratio(ratio.aspect())
            .rounded(px(t.radius.md))
            .overflow_hidden()
            .bg(token_color(|c| c.control_default))
            .role(AccessibilityRole::Image)
            .label(self.alt);

        if let Some(src) = self.src {
            frame = frame.child(image(ImageSrc::from(src)).w_full().h_full());
        } else {
            frame = frame.items_center().justify_center().child(
                icon(tokens::Icon::Image)
                    .icon_size(IconSize::Lg)
                    .text_color(token_color(|c| c.text_tertiary)),
            );
        }

        if let Some(badge) = self.badge {
            frame = frame.child(
                view()
                    .absolute()
                    .bottom(px(t.space.s2))
                    .right(px(t.space.s2))
                    .px(px(t.space.s2))
                    .py(px(2.0))
                    .rounded(px(t.radius.sm))
                    .bg(token_color(|c| c.overlay_background))
                    .child(
                        nsh_core::prelude::text(badge)
                            .typography(t.typography.footnote)
                            .text_color(token_color(|c| c.overlay_text)),
                    ),
            );
        }

        if let Some(progress) = self.progress {
            let pct = progress.clamp(0.0, 1.0);
            frame = frame.child(
                view()
                    .absolute()
                    .bottom(px(0.0))
                    .left(px(0.0))
                    .right(px(0.0))
                    .h(px(3.0))
                    .bg(token_color(|c| c.overlay_background))
                    .child(
                        view()
                            .h_full()
                            .w(percentage(pct))
                            .bg(token_color(|c| c.overlay_accent)),
                    ),
            );
        }

        apply_style(frame, self.style).into_element()
    }
}

/// Layout orientation for [`MediaCard`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum MediaCardLayout {
    #[default]
    Vertical,
    Horizontal,
}

/// Media thumbnail paired with title, metadata, optional leading avatar/icon, and action.
pub struct MediaCard {
    title: SharedString,
    layout: Option<MediaCardLayout>,
    src: Option<SharedString>,
    alt: SharedString,
    ratio: Option<ThumbnailRatio>,
    badge: Option<SharedString>,
    progress: Option<f32>,
    meta: Option<SharedString>,
    leading: Option<AnyElement>,
    action: Option<AnyElement>,
    on_press: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl MediaCard {
    pub fn new(title: impl Into<SharedString>, alt: impl Into<SharedString>) -> Self {
        Self {
            title: title.into(),
            layout: None,
            src: None,
            alt: alt.into(),
            ratio: None,
            badge: None,
            progress: None,
            meta: None,
            leading: None,
            action: None,
            on_press: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn layout(mut self, layout: MediaCardLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    pub fn src(mut self, src: impl Into<SharedString>) -> Self {
        self.src = Some(src.into());
        self
    }

    pub const fn ratio(mut self, ratio: ThumbnailRatio) -> Self {
        self.ratio = Some(ratio);
        self
    }

    pub fn badge(mut self, badge: impl Into<SharedString>) -> Self {
        self.badge = Some(badge.into());
        self
    }

    pub const fn progress(mut self, progress: f32) -> Self {
        self.progress = Some(progress);
        self
    }

    pub fn meta(mut self, meta: impl Into<SharedString>) -> Self {
        self.meta = Some(meta.into());
        self
    }

    pub fn leading(mut self, leading: impl IntoElement) -> Self {
        self.leading = Some(leading.into_element());
        self
    }

    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.action = Some(action.into_element());
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(MediaCard);

impl IntoElement for MediaCard {
    fn into_element(self) -> AnyElement {
        let layout = self
            .layout
            .or_else(|| defaults().media_card.layout)
            .unwrap_or_default();
        let t = theme();

        let mut thumb = Thumbnail::new(self.alt).ratio(self.ratio.unwrap_or(ThumbnailRatio::Wide));
        if let Some(src) = self.src {
            thumb = thumb.src(src);
        }
        if let Some(badge) = self.badge {
            thumb = thumb.badge(badge);
        }
        if let Some(progress) = self.progress {
            thumb = thumb.progress(progress);
        }

        let mut text_col = view().flex_col().flex_1().gap(px(t.space.s1)).child(
            text(self.title)
                .variant(TextVariant::Label)
                .tone(TextTone::Primary)
                .max_lines(2),
        );
        if let Some(meta) = self.meta {
            text_col = text_col.child(
                text(meta)
                    .variant(TextVariant::Detail)
                    .tone(TextTone::Secondary),
            );
        }

        let mut body_row = view().flex_row().items_start().gap(px(t.space.s2));
        if let Some(leading) = self.leading {
            body_row = body_row.child(leading);
        }
        body_row = body_row.child(text_col);
        if let Some(action) = self.action {
            body_row = body_row.child(action);
        }

        let mut container = view()
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .p(px(t.space.s2))
            .gap(px(t.space.s3));

        match layout {
            MediaCardLayout::Vertical => {
                container = container.flex_col().child(thumb.w_full()).child(body_row);
            }
            MediaCardLayout::Horizontal => {
                container = container
                    .flex_row()
                    .items_center()
                    .child(thumb.w(px(140.0)))
                    .child(body_row.flex_1());
            }
        }

        if let Some(cb) = self.on_press {
            container = container
                .hover(|s| s.bg(token_color(|c| c.control_hover)))
                .active(|s| s.bg(token_color(|c| c.control_pressed)))
                .on_press(move || cb());
        }

        apply_style(container, self.style).into_element()
    }
}

/// Shape token for [`Skeleton`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SkeletonShape {
    #[default]
    Rect,
    Circle,
    Text,
}

/// Loading placeholder box.
pub struct Skeleton {
    shape: Option<SkeletonShape>,
    width: Option<f32>,
    height: Option<f32>,
    style: StyleRefinement,
}

impl Skeleton {
    pub fn new() -> Self {
        Self {
            shape: None,
            width: None,
            height: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn shape(mut self, shape: SkeletonShape) -> Self {
        self.shape = Some(shape);
        self
    }

    pub const fn width(mut self, width: f32) -> Self {
        self.width = Some(width);
        self
    }

    pub const fn height(mut self, height: f32) -> Self {
        self.height = Some(height);
        self
    }
}

impl Default for Skeleton {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(Skeleton);

impl IntoElement for Skeleton {
    fn into_element(self) -> AnyElement {
        let shape = self
            .shape
            .or_else(|| defaults().skeleton.shape)
            .unwrap_or_default();
        let t = theme();
        let (default_w, default_h, radius) = match shape {
            SkeletonShape::Rect => (120.0, 40.0, t.radius.md),
            SkeletonShape::Circle => (40.0, 40.0, t.radius.full),
            SkeletonShape::Text => (160.0, 14.0, t.radius.sm),
        };
        apply_style(
            view()
                .w(px(self.width.unwrap_or(default_w)))
                .h(px(self.height.unwrap_or(default_h)))
                .rounded(px(radius))
                .bg(token_color(|c| c.skeleton_background)),
            self.style,
        )
        .into_element()
    }
}

/// Slide item for [`Carousel`].
pub struct CarouselItem {
    pub label: SharedString,
    pub content: AnyElement,
}

impl CarouselItem {
    pub fn new(label: impl Into<SharedString>, content: impl IntoElement) -> Self {
        Self {
            label: label.into(),
            content: content.into_element(),
        }
    }
}

/// Horizontal slide carousel with optional previous/next controls and dot indicators.
pub struct Carousel {
    label: SharedString,
    items: Vec<CarouselItem>,
    index: usize,
    looping: bool,
    show_controls: bool,
    show_indicators: bool,
    on_index_change: Option<Rc<dyn Fn(usize)>>,
    style: StyleRefinement,
}

impl Carousel {
    pub fn new(
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = CarouselItem>,
    ) -> Self {
        Self {
            label: label.into(),
            items: items.into_iter().collect(),
            index: 0,
            looping: false,
            show_controls: true,
            show_indicators: true,
            on_index_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn index(mut self, index: usize) -> Self {
        self.index = index;
        self
    }

    pub const fn looping(mut self, looping: bool) -> Self {
        self.looping = looping;
        self
    }

    pub const fn show_controls(mut self, show: bool) -> Self {
        self.show_controls = show;
        self
    }

    pub const fn show_indicators(mut self, show: bool) -> Self {
        self.show_indicators = show;
        self
    }

    pub fn on_index_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_index_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Carousel);

impl IntoElement for Carousel {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let count = self.items.len();
        let active = signal(self.index.min(count.saturating_sub(1)));
        let looping = self.looping;
        let on_change = self.on_index_change;

        let slides: Vec<AnyElement> = self.items.into_iter().map(|i| i.content).collect();
        let mut stage = view()
            .w_full()
            .rounded(px(t.radius.md))
            .overflow_hidden()
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default));

        for (idx, slide) in slides.into_iter().enumerate() {
            stage = stage.child(
                view()
                    .w_full()
                    .style_when(move || active.get() != idx, |st| st.hidden())
                    .child(slide),
            );
        }

        let mut container = view()
            .flex_col()
            .gap(px(t.space.s2))
            .role(AccessibilityRole::Group)
            .label(self.label)
            .child(stage);

        if (self.show_controls || self.show_indicators) && count > 1 {
            let mut bar = view().flex_row().items_center().justify_between();
            if self.show_controls {
                let on_prev = on_change.clone();
                bar = bar.child(
                    nsh_base::button()
                        .accessibility_label(Some(l.previous_slide))
                        .px(px(t.space.s2))
                        .py(px(t.space.s1))
                        .rounded(px(t.radius.sm))
                        .hover(|s| s.bg(token_color(|c| c.control_hover)))
                        .on_press(move |(): &()| {
                            let cur = active.get_untracked();
                            let next = if cur > 0 {
                                cur - 1
                            } else if looping {
                                count - 1
                            } else {
                                cur
                            };
                            if next != cur {
                                active.set(next);
                                if let Some(cb) = &on_prev {
                                    cb(next);
                                }
                            }
                        })
                        .child(icon(tokens::Icon::ChevronLeft).icon_size(IconSize::Sm)),
                );
            } else {
                bar = bar.child(view());
            }

            if self.show_indicators {
                let mut dots = view().flex_row().items_center().gap(px(t.space.s1));
                for idx in 0..count {
                    let on_dot = on_change.clone();
                    dots = dots.child(
                        nsh_base::button()
                            .size(px(8.0))
                            .rounded(px(t.radius.full))
                            .bg(move || {
                                if active.get() == idx {
                                    token_color(|c| c.accent_default)
                                } else {
                                    token_color(|c| c.border_strong)
                                }
                            })
                            .on_press(move |(): &()| {
                                active.set(idx);
                                if let Some(cb) = &on_dot {
                                    cb(idx);
                                }
                            }),
                    );
                }
                bar = bar.child(dots);
            }

            if self.show_controls {
                let on_next = on_change;
                bar = bar.child(
                    nsh_base::button()
                        .accessibility_label(Some(l.next_slide))
                        .px(px(t.space.s2))
                        .py(px(t.space.s1))
                        .rounded(px(t.radius.sm))
                        .hover(|s| s.bg(token_color(|c| c.control_hover)))
                        .on_press(move |(): &()| {
                            let cur = active.get_untracked();
                            let next = if cur + 1 < count {
                                cur + 1
                            } else if looping {
                                0
                            } else {
                                cur
                            };
                            if next != cur {
                                active.set(next);
                                if let Some(cb) = &on_next {
                                    cb(next);
                                }
                            }
                        })
                        .child(icon(tokens::Icon::ChevronRight).icon_size(IconSize::Sm)),
                );
            } else {
                bar = bar.child(view());
            }

            container = container.child(bar);
        }

        apply_style(container, self.style).into_element()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_icon_is_handed_to_nsh_as_a_data_uri() {
        // The markup as it is would be read as a path, and nothing would be drawn.
        for icon in [tokens::Icon::Check, tokens::Icon::X] {
            for markup in [icon.svg(), icon.filled_svg()] {
                let shown = format!("{:?}", source(markup));
                assert!(shown.contains("data:image/svg+xml,"), "{shown}");
                assert!(!shown.contains("<svg"), "{shown}");
            }
        }
    }
}
