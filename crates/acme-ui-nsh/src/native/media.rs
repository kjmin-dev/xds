use nsh_core::prelude::*;

use super::{
    AvatarSize, IconName, IconSize, MediaCardLayout, Person, SkeletonShape, ThumbnailRatio,
    rendered,
};
use crate::components::media as c;

/// The props of [`Avatar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct AvatarProps {
    /// Whose it is: the initials show while there is no picture.
    pub name: Prop<SharedString>,
    /// The address of its picture.
    pub src: Prop<Option<SharedString>>,
    /// How large it is.
    pub size: Prop<Option<AvatarSize>>,
}

/// Stands for a person or a team by a picture, or by their initials when there is none.
#[component]
pub fn Avatar(props: AvatarProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Avatar::new(props.name.get());
        if let Some(value) = props.src.get() {
            it = it.src(value);
        }
        if let Some(value) = props.size.get() {
            it = it.avatar_size(value);
        }
        it.into_element()
    })
}

/// The props of [`AvatarStack`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct AvatarStackProps {
    /// Whose faces it shows.
    #[prop(default)]
    pub people: Prop<Vec<Person>>,
    /// How many faces show before the rest become a count.
    pub max: Prop<Option<usize>>,
    /// How large it is.
    pub size: Prop<Option<AvatarSize>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
}

/// Several people in the room of one: overlapping avatars, and a count of those that did not fit.
#[component]
pub fn AvatarStack(props: AvatarStackProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::AvatarStack::new(props.people.get());
        if let Some(value) = props.max.get() {
            it = it.max(value);
        }
        if let Some(value) = props.size.get() {
            it = it.avatar_size(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        it.into_element()
    })
}

/// A slide of a [`Carousel`]. `renderItem` draws it.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct CarouselItem {
    /// What a screen reader calls the slide.
    pub label: SharedString,
}

/// The props of [`Carousel`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CarouselProps {
    /// What a screen reader calls it.
    pub label: Prop<SharedString>,
    /// Its slides.
    #[prop(default)]
    pub items: Prop<Vec<CarouselItem>>,
    /// Draws the slide at this place, counted from 0.
    pub render_item: Prop<Option<Renderer<usize>>>,
    /// The slide shown, counted from 0. The app keeps it.
    pub index: Prop<Option<usize>>,
    /// After the last slide comes the first.
    #[prop(rename = "loop")]
    pub looping: Prop<Option<bool>>,
    /// It shows the actions to the next and the previous slide.
    pub show_controls: Prop<Option<bool>>,
    /// It shows a dot for each slide.
    pub show_indicators: Prop<Option<bool>>,
}

/// The events of a [`Carousel`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CarouselEvent {
    /// The user went to another slide.
    IndexChange(usize),
}

/// Slides shown one at a time, with controls to the next and the previous and a dot for each.
#[component]
pub fn Carousel(props: CarouselProps, cx: Scope<CarouselEvent>) -> impl IntoElement {
    dynamic(move || {
        let render = props.render_item.get();
        let items = props
            .items
            .get()
            .into_iter()
            .enumerate()
            .map(|(index, item)| {
                c::CarouselItem::new(
                    item.label,
                    rendered(render.as_ref(), index.to_string(), index),
                )
            });
        let mut it = c::Carousel::new(props.label.get(), items);
        if let Some(value) = props.index.get() {
            it = it.index(value);
        }
        if let Some(value) = props.looping.get() {
            it = it.looping(value);
        }
        if let Some(value) = props.show_controls.get() {
            it = it.show_controls(value);
        }
        if let Some(value) = props.show_indicators.get() {
            it = it.show_indicators(value);
        }
        it = it.on_index_change(move |value| cx.emit(CarouselEvent::IndexChange(value)));
        it.into_element()
    })
}

/// The props of [`Icon`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct IconProps {
    /// Which icon.
    pub name: Prop<IconName>,
    /// How large it is.
    pub size: Prop<Option<IconSize>>,
    /// Stroke and fill color override (CSS hex or rgb/rgba string); defaults to the primary text color.
    pub color: Prop<Option<SharedString>>,
    /// Drawn filled, not outlined.
    pub filled: Prop<Option<bool>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// It points the other way where text runs from the right.
    pub directional: Prop<Option<bool>>,
    /// Turned by this many degrees.
    pub rotate: Prop<Option<f32>>,
}

/// A drawing from design/icons, in the color of the text around it. `filled` marks a selected state on an icon made of closed shapes.
#[component]
pub fn Icon(props: IconProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::icon(props.name.get().0);
        if let Some(value) = props.size.get() {
            it = it.icon_size(value);
        }
        if let Some(raw) = props.color.get()
            && let Some(parsed) = crate::theme::parse_css_color(raw.as_str())
        {
            it = it.color(parsed);
        }
        if let Some(value) = props.filled.get() {
            it = it.filled(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.directional.get() {
            it = it.directional(value);
        }
        if let Some(value) = props.rotate.get() {
            it = it.rotate(value);
        }
        it.into_element()
    })
}

/// The props of [`MediaCard`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct MediaCardProps {
    /// Its title.
    pub title: Prop<SharedString>,
    /// The direction it is laid out in.
    pub layout: Prop<Option<MediaCardLayout>>,
    /// The address of its picture.
    pub src: Prop<Option<SharedString>>,
    /// What the picture shows, for a screen reader.
    pub alt: Prop<SharedString>,
    /// The shape of its picture.
    pub ratio: Prop<Option<ThumbnailRatio>>,
    /// A word over a corner of its picture.
    pub badge: Prop<Option<SharedString>>,
    /// How far along it is, as a bar on its picture: from 0 to 1.
    pub progress: Prop<Option<f32>>,
    /// A line of detail under its title.
    pub meta: Prop<Option<SharedString>>,
    /// What sits at its start.
    pub leading: Prop<Option<Slot>>,
    /// An action at its end: a button.
    pub action: Prop<Option<Slot>>,
}

/// The events of a [`MediaCard`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum MediaCardEvent {
    /// It was pressed.
    Press,
}

/// A thumbnail with its title and details: a video in a feed, an article in a list. Vertical, or horizontal with the picture at the start.
#[component]
pub fn MediaCard(props: MediaCardProps, cx: Scope<MediaCardEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::MediaCard::new(props.title.get(), props.alt.get());
        if let Some(value) = props.layout.get() {
            it = it.layout(value);
        }
        if let Some(value) = props.src.get() {
            it = it.src(value);
        }
        if let Some(value) = props.ratio.get() {
            it = it.ratio(value);
        }
        if let Some(value) = props.badge.get() {
            it = it.badge(value);
        }
        if let Some(value) = props.progress.get() {
            it = it.progress(value);
        }
        if let Some(value) = props.meta.get() {
            it = it.meta(value);
        }
        if let Some(value) = props.leading.get() {
            it = it.leading(value.element());
        }
        if let Some(value) = props.action.get() {
            it = it.action(value.element());
        }
        it = it.on_press(move || cx.emit(MediaCardEvent::Press));
        it.into_element()
    })
}

/// The props of [`Skeleton`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SkeletonProps {
    /// What it stands in for: a block, a circle or a line of text.
    pub shape: Prop<Option<SkeletonShape>>,
    /// Its width, in points.
    pub width: Prop<Option<f32>>,
    /// Its height, in points.
    pub height: Prop<Option<f32>>,
}

/// Holds the place of content that is loading, in the shape of what will come.
#[component]
pub fn Skeleton(props: SkeletonProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Skeleton::new();
        if let Some(value) = props.shape.get() {
            it = it.shape(value);
        }
        if let Some(value) = props.width.get() {
            it = it.width(value);
        }
        if let Some(value) = props.height.get() {
            it = it.height(value);
        }
        it.into_element()
    })
}

/// The props of [`Thumbnail`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ThumbnailProps {
    /// The address of its picture.
    pub src: Prop<Option<SharedString>>,
    /// What the picture shows, for a screen reader.
    pub alt: Prop<SharedString>,
    /// The shape of its picture.
    pub ratio: Prop<Option<ThumbnailRatio>>,
    /// A word over a corner of its picture.
    pub badge: Prop<Option<SharedString>>,
    /// How far along it is, as a bar on its picture: from 0 to 1.
    pub progress: Prop<Option<f32>>,
}

/// A picture in a fixed shape, for a video, an article or a product, with an optional badge and a bar for how much was watched.
#[component]
pub fn Thumbnail(props: ThumbnailProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Thumbnail::new(props.alt.get());
        if let Some(value) = props.src.get() {
            it = it.src(value);
        }
        if let Some(value) = props.ratio.get() {
            it = it.ratio(value);
        }
        if let Some(value) = props.badge.get() {
            it = it.badge(value);
        }
        if let Some(value) = props.progress.get() {
            it = it.progress(value);
        }
        it.into_element()
    })
}
