//! Scrollable feed for agent and user messages that follows the newest one while the reader is at
//! the bottom, with a control that goes back there.
//!
//! A short feed takes its messages as children, and draws them all. A long one takes a number of
//! messages and a function that draws one, and goes through GPUI's list, which draws those near
//! the view, measures each as it is drawn, and keeps its place by a message and not by a height,
//! so what is read stays where it is as the heights above it become known.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ClickEvent, ElementId, FocusHandle, FollowMode, InteractiveElement as _,
    IntoElement, KeyDownEvent, ListAlignment, ListOffset, ListState, ParentElement, Pixels,
    Refineable as _, RenderOnce, Role, ScrollHandle, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, accesskit, div, list, point, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::TypographyExt as _;
use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::button;
use crate::color;
use crate::components::shadow;
use crate::controls::focus_handle;
use crate::labels;
use crate::palette;
use crate::theme::theme;

type JumpHandler = Rc<dyn Fn(&mut Window, &mut App)>;
type AtBottomHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;
type ItemKey = Rc<dyn Fn(usize) -> SharedString>;
type RenderItem = Rc<dyn Fn(usize, &mut Window, &mut App) -> AnyElement>;

/// How far beyond the view a long feed measures its messages, in pixels: about a message at each
/// side, so a scroll does not come upon one whose height is not known.
const OVERDRAW: f32 = 256.0;

/// How high a message is taken to be until it is drawn, in pixels, so the scrollbar of a long feed
/// says how long it is.
const MESSAGE: f32 = 96.0;

/// A feed is at its end within this many pixels of it: a layout ends on fractions of one.
const SLACK: Pixels = px(1.0);

/// Scrollable feed for agent and user messages with a jump-to-latest control.
///
/// The feed scrolls within the height the app gives it (`.h(…)`, `.flex_1()`), and is never
/// higher than the window. A long feed (`count`, `render_item`) fills its parent.
#[derive(IntoElement)]
pub struct Conversation {
    id: ElementId,
    label: SharedString,
    empty: Option<SharedString>,
    streaming: bool,
    at_bottom: Option<bool>,
    jump_to_latest_label: Option<SharedString>,
    children: Vec<AnyElement>,
    count: usize,
    item_key: Option<ItemKey>,
    render_item: Option<RenderItem>,
    on_jump_to_latest: Option<JumpHandler>,
    on_at_bottom_change: Option<AtBottomHandler>,
    style: StyleRefinement,
}

impl Conversation {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            empty: None,
            streaming: false,
            at_bottom: None,
            jump_to_latest_label: None,
            children: Vec::new(),
            count: 0,
            item_key: None,
            render_item: None,
            on_jump_to_latest: None,
            on_at_bottom_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    /// Whether the newest message is still being written. Assistive technology is told of it
    /// when it is whole.
    pub const fn streaming(mut self, streaming: bool) -> Self {
        self.streaming = streaming;
        self
    }

    /// Whether the feed is at its end, when the app decides: `true` takes it there, `false`
    /// leaves it where it is and shows the jump control. Without it the feed goes by its own
    /// scroll.
    pub const fn at_bottom(mut self, at_bottom: bool) -> Self {
        self.at_bottom = Some(at_bottom);
        self
    }

    pub fn jump_to_latest_label(mut self, label: impl Into<SharedString>) -> Self {
        self.jump_to_latest_label = Some(label.into());
        self
    }

    /// How many messages `render_item` draws.
    pub const fn count(mut self, count: usize) -> Self {
        self.count = count;
        self
    }

    /// What tells a message from the others, by its place. With it the feed keeps its place when
    /// earlier messages are put before those it has.
    pub fn item_key<K: Into<SharedString>>(mut self, key: impl Fn(usize) -> K + 'static) -> Self {
        self.item_key = Some(Rc::new(move |index| key(index).into()));
        self
    }

    /// Draws the message at a place, from the oldest, in the place of children. Only the
    /// messages near those in view are drawn.
    pub fn render_item<E: IntoElement>(
        mut self,
        render: impl Fn(usize, &mut Window, &mut App) -> E + 'static,
    ) -> Self {
        self.render_item = Some(Rc::new(move |index, window, cx| {
            render(index, window, cx).into_any_element()
        }));
        self
    }

    /// Called after the jump control took the feed to its end.
    pub fn on_jump_to_latest(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_jump_to_latest = Some(Rc::new(handler));
        self
    }

    /// Called when the scroll reaches the feed's end and when it leaves it.
    pub fn on_at_bottom_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_at_bottom_change = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for Conversation {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Conversation {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// Where two lists of keys differ: the range of `old` that was replaced, and by how many.
fn key_change(old: &[SharedString], new: &[SharedString]) -> (std::ops::Range<usize>, usize) {
    let start = old.iter().zip(new).take_while(|(a, b)| a == b).count();
    let end = old[start..]
        .iter()
        .rev()
        .zip(new[start..].iter().rev())
        .take_while(|(a, b)| a == b)
        .count();
    (start..old.len() - end, new.len() - end - start)
}

/// What a feed keeps from frame to frame.
struct Feed {
    /// Holds the scroll of a feed drawn by `render_item`, and the heights it knows.
    list: ListState,
    keys: Vec<SharedString>,
    /// Holds the scroll of a feed of children.
    scroll: ScrollHandle,
    /// Where `scroll` was when it was last laid out. Further up than that, the reader moved it.
    settled: Pixels,
    /// Whether a feed of children stays at its end. A list knows that itself.
    following: bool,
    /// What the scroll said when the feed was last laid out.
    at_bottom: bool,
    /// Whether there is more than the view shows.
    overflows: bool,
    /// How wide the list was when it was last laid out.
    width: Pixels,
    given: Option<bool>,
    /// The first message that is news to assistive technology. Those before it were there when
    /// the feed was opened, or come back into view as the reader scrolls.
    fresh: usize,
    on_change: Option<AtBottomHandler>,
}

impl Feed {
    fn new(count: usize) -> Self {
        let list = ListState::new(0, ListAlignment::Top, px(OVERDRAW));
        list.set_follow_mode(FollowMode::Tail);
        Self {
            list,
            keys: Vec::new(),
            scroll: ScrollHandle::new(),
            settled: Pixels::ZERO,
            following: true,
            at_bottom: true,
            overflows: false,
            width: Pixels::ZERO,
            given: None,
            fresh: count,
            on_change: None,
        }
    }

    /// Goes to the end and stays there.
    fn follow(&mut self) {
        self.following = true;
        self.list.set_follow_mode(FollowMode::Tail);
        self.scroll.scroll_to_bottom();
    }

    /// Stays where it is.
    fn release(&mut self) {
        self.following = false;
        self.list.set_follow_mode(FollowMode::Normal);
    }

    /// Takes the heights that are not known for a guess, and those that are for one until each is
    /// drawn again.
    fn guess_heights(&self) {
        drop(self.list.clone().with_uniform_item_height(px(MESSAGE)));
    }

    /// Takes the app's word, which counts when it changes: between two words the feed goes by
    /// its scroll, so a scroll up lets go of the end at once.
    fn take_word(&mut self, given: Option<bool>) {
        if given == self.given {
            return;
        }
        self.given = given;
        match given {
            Some(true) => self.follow(),
            Some(false) => self.release(),
            None => {}
        }
    }

    /// Takes the messages of a feed drawn by `render_item`.
    fn take_items(&mut self, count: usize, key: impl Fn(usize) -> SharedString) {
        let ends = |index: usize| self.keys.get(index).is_some_and(|old| *old == key(index));
        let same =
            self.keys.len() == count && (count == 0 || (ends(0) && ends(count.saturating_sub(1))));
        if !same {
            let keys: Vec<_> = (0..count).map(key).collect();
            let (replaced, by) = key_change(&self.keys, &keys);
            if replaced == (0..self.keys.len()) {
                // Another conversation, or the first one.
                self.list.reset(count);
                self.guess_heights();
                self.fresh = if self.keys.is_empty() {
                    self.fresh
                } else {
                    count
                };
                if self.given != Some(false) {
                    self.follow();
                }
            } else {
                self.list.splice(replaced.clone(), by);
                if replaced.start < self.fresh {
                    self.fresh = (self.fresh + by).saturating_sub(replaced.len()).min(count);
                }
                // The heights that are known become guesses too, since the first and the last
                // message have the room at the feed's ends. Each is measured as it is drawn.
                self.guess_heights();
            }
            self.keys = keys;
        }
        if !self.at_bottom {
            // What is drawn from now on until the end is reached is what is scrolled to.
            self.fresh = count;
        }
    }

    /// Takes the number of children, and whether the reader scrolled up from the end.
    fn take_children(&mut self, count: usize) {
        self.fresh = self.fresh.min(count);
        if self.offset(false) > self.settled + SLACK / 2.0 {
            self.following = false;
        }
        if self.following {
            self.scroll.scroll_to_bottom();
        }
    }

    fn offset(&self, windowed: bool) -> Pixels {
        if windowed {
            self.list.scroll_px_offset_for_scrollbar().y
        } else {
            // GPUI holds the scroll in its bounds only as it lays the feed out.
            let max = self.scroll.max_offset().y;
            self.scroll.offset().y.clamp(-max, px(0.0))
        }
    }

    /// Notes where the scroll is once the feed is laid out, and says whether it is at the end
    /// when that changed.
    fn laid_out(&mut self, windowed: bool) -> Option<bool> {
        let width = self.list.viewport_bounds().size.width;
        let resized = windowed && width != self.width;
        if resized {
            // A list of another width forgets every height, the guesses too.
            self.width = width;
            self.guess_heights();
        }
        let offset = self.offset(windowed);
        let max = if windowed {
            self.list.max_offset_for_scrollbar().y
        } else {
            self.scroll.max_offset().y
        };
        self.settled = offset;
        let at_bottom = max + offset <= SLACK;
        if at_bottom && self.given != Some(false) {
            let following = if windowed {
                self.list.is_following_tail()
            } else {
                self.following
            };
            if !following {
                self.follow();
            }
        }
        let changed = resized || at_bottom != self.at_bottom || (max > SLACK) != self.overflows;
        self.at_bottom = at_bottom;
        self.overflows = max > SLACK;
        changed.then_some(at_bottom)
    }

    /// Moves the scroll by `distance`, down when it is positive.
    fn scroll_by(&self, distance: Pixels, windowed: bool) {
        if windowed {
            self.list.scroll_by(distance);
        } else {
            let offset = self.scroll.offset();
            let y = (offset.y - distance).clamp(-self.scroll.max_offset().y, px(0.0));
            self.scroll.set_offset(point(offset.x, y));
        }
    }

    /// Scrolls by a key pressed on the feed, and says whether it was one that scrolls.
    fn key(&mut self, key: &str, windowed: bool, line: Pixels) -> bool {
        let view = if windowed {
            self.list.viewport_bounds()
        } else {
            self.scroll.bounds()
        };
        // A page keeps a line of what was read.
        let page = (view.size.height - line).max(line);
        match key {
            "up" => self.scroll_by(-line, windowed),
            "down" => self.scroll_by(line, windowed),
            "pageup" => self.scroll_by(-page, windowed),
            "pagedown" => self.scroll_by(page, windowed),
            "home" if windowed => self.list.scroll_to(ListOffset {
                item_ix: 0,
                offset_in_item: px(0.0),
            }),
            "home" => self.scroll.set_offset(point(px(0.0), px(0.0))),
            "end" => self.follow(),
            _ => return false,
        }
        true
    }
}

/// A message in its row, the `place`th of `count`, which assistive technology is told since not
/// every row is drawn. One that is no news is not said by the live region the feed is.
fn row(
    key: SharedString,
    (place, count): (usize, usize),
    news: bool,
    message: AnyElement,
) -> impl IntoElement + Styled {
    a11y_flags(
        div()
            .id(ElementId::Name(key))
            .role(Role::ListItem)
            .aria_position_in_set(place)
            .aria_size_of_set(count)
            .flex()
            .flex_col()
            .flex_none()
            .child(message),
        NodeFlags {
            live: (!news).then_some(accesskit::Live::Off),
            ..NodeFlags::default()
        },
    )
}

impl RenderOnce for Conversation {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let gap = px(t.space.s3);
        let inset = px(t.space.s4);
        let windowed = self.render_item.is_some();
        let count = if windowed {
            self.count
        } else {
            self.children.len()
        };
        let state = window.use_keyed_state((self.id.clone(), "state"), cx, |_, _| Feed::new(count));
        let item_key = self
            .item_key
            .unwrap_or_else(|| Rc::new(|index| index.to_string().into()));
        let (list_state, scroll, at_bottom, overflows, fresh) = state.update(cx, |feed, _| {
            feed.on_change = self.on_at_bottom_change;
            feed.take_word(self.at_bottom);
            if windowed {
                feed.take_items(count, |index| item_key(index));
            } else {
                feed.take_children(count);
            }
            (
                feed.list.clone(),
                feed.scroll.clone(),
                self.at_bottom.unwrap_or(feed.at_bottom),
                feed.overflows,
                feed.fresh,
            )
        });
        let streaming = self.streaming;
        // The newest message is said once, when it is whole.
        let is_news = move |index: usize| index >= fresh && !(streaming && index + 1 == count);

        let feed_id: ElementId = (self.id.clone(), "feed").into();
        let focus: FocusHandle = focus_handle(&feed_id, window, cx);
        let focused = focus.is_focused(window);
        // The list reads its scroll as it draws, not as the feed does, so a scroll has to say
        // that there is something to draw again.
        let scrolled = state.downgrade();
        list_state.set_scroll_handler(move |_, _, cx| {
            let scrolled = scrolled.clone();
            // It is called while the list's own state is held.
            cx.defer(move |cx| {
                let _ = scrolled.update(cx, |_, cx| cx.notify());
            });
        });

        // GPUI draws no scrollbar of its own, so this part does not scroll, and draws it.
        let frame = div()
            .relative()
            .flex()
            .flex_col()
            .flex_grow(1.0)
            .flex_shrink(1.0)
            .min_h_0()
            .w_full();
        let frame =
            if count == 0 {
                frame.children(self.empty.map(|empty| {
                    div()
                        .flex()
                        .flex_grow(1.0)
                        .items_center()
                        .justify_center()
                        .px(inset)
                        .py(px(t.space.s6))
                        .typography(t.typography.body)
                        .text_color(color(c.text_secondary))
                        .child(empty)
                }))
            } else if let Some(render_item) = self.render_item {
                frame
                    .child(
                        list(list_state.clone(), move |index, window, cx| {
                            let message = render_item(index, window, cx);
                            // Half of the gap on each side, and the feed's own inset at its ends.
                            row(item_key(index), (index + 1, count), is_news(index), message)
                                .px(inset)
                                .pt(if index == 0 { inset } else { gap / 2.0 })
                                .pb(if index + 1 == count { inset } else { gap / 2.0 })
                                .into_any_element()
                        })
                        .size_full(),
                    )
                    .vertical_scrollbar(&list_state)
            } else {
                frame
                    .child(
                        div()
                            .id((self.id.clone(), "scroll"))
                            .flex()
                            .flex_col()
                            .min_h_0()
                            .gap(gap)
                            .p(inset)
                            .overflow_y_scroll()
                            .track_scroll(&scroll)
                            .children(self.children.into_iter().enumerate().map(
                                |(index, message)| {
                                    row(
                                        index.to_string().into(),
                                        (index + 1, count),
                                        is_news(index),
                                        message,
                                    )
                                },
                            )),
                    )
                    .vertical_scrollbar(&scroll)
            };
        let line = px(t.space.s10);
        let feed = frame
            .id(feed_id)
            .role(Role::Log)
            .aria_label(self.label)
            // With nothing out of view there is nothing to scroll by the keys.
            .track_focus(&focus.clone().tab_index(0).tab_stop(overflows))
            .on_scroll({
                let state = state.clone();
                move |_, _, cx| {
                    // GPUI tells every scroll area under the pointer of a turn of the wheel. A
                    // page around the feed scrolls only when the feed cannot go further.
                    let feed = state.read(cx);
                    if feed.offset(windowed) != feed.settled {
                        cx.stop_propagation();
                    }
                }
            })
            .on_key_down({
                let (state, focus) = (state.clone(), focus.clone());
                move |event: &KeyDownEvent, window, cx| {
                    // Not a key pressed in a control of a message.
                    if !focus.is_focused(window) || event.keystroke.modifiers.modified() {
                        return;
                    }
                    let scrolls = state.update(cx, |feed, cx| {
                        cx.notify();
                        feed.key(&event.keystroke.key, windowed, line)
                    });
                    if scrolls {
                        cx.stop_propagation();
                    }
                }
            })
            // After the feed in the order of the children, so it is laid out by then.
            .on_prepaint({
                let state = state.clone();
                move |bounds, window, cx| {
                    if count == 0 || bounds.size.height <= px(0.0) {
                        return;
                    }
                    let was = state.read(cx).at_bottom;
                    let Some(at_bottom) = state.update(cx, |feed, _| feed.laid_out(windowed))
                    else {
                        return;
                    };
                    window.defer(cx, move |window, cx| {
                        let on_change = state.update(cx, |feed, cx| {
                            cx.notify();
                            feed.on_change.clone()
                        });
                        if at_bottom != was
                            && let Some(on_change) = on_change
                        {
                            on_change(at_bottom, window, cx);
                        }
                    });
                }
            });
        let feed = a11y_flags(
            feed,
            NodeFlags {
                live: Some(accesskit::Live::Polite),
                busy: streaming,
                ..NodeFlags::default()
            },
        );

        let mut root = div()
            .id(self.id.clone())
            .relative()
            .flex()
            .flex_col()
            .min_h_0()
            .max_h(window.viewport_size().height)
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_base))
            .overflow_hidden()
            // A list has no height of its own: it fills what it is given, and is never so low
            // that nothing can be read.
            .when(windowed, |root| root.h_full().min_h(px(t.space.s16 * 3.0)))
            .when(focused, |root| root.focus_ring_style(window, cx))
            .child(feed);

        if !at_bottom && count > 0 {
            let on_jump = self.on_jump_to_latest;
            let label = self
                .jump_to_latest_label
                .unwrap_or_else(|| labels(cx).jump_to_latest);
            let jump = button((self.id, "jump-to-latest"), label)
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm)
                .icon_start(tokens::Icon::ArrowDown)
                .rounded_full()
                .shadow(shadow(t.shadow.raised))
                .on_click(move |event, window, cx| {
                    state.update(cx, |feed, cx| {
                        feed.follow();
                        cx.notify();
                    });
                    // The control goes away as the feed arrives, and would take the focus of
                    // the keyboard with it.
                    if matches!(event, ClickEvent::Keyboard(_)) {
                        focus.focus(window, cx);
                    }
                    if let Some(on_jump) = &on_jump {
                        on_jump(window, cx);
                    }
                });
            root = root.child(
                div()
                    .absolute()
                    .bottom(px(t.space.s3))
                    .left_0()
                    .right_0()
                    .flex()
                    .justify_center()
                    .child(jump),
            );
        }

        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use gpui_kit::{
        Context, IntoElement, ListState, ParentElement as _, Pixels, Render, SharedString,
        Styled as _, TestAppContext, Window, div, list, px,
    };

    use super::{Feed, MESSAGE, key_change};

    fn keys(text: &str) -> Vec<SharedString> {
        text.split_whitespace()
            .map(|key| key.to_owned().into())
            .collect()
    }

    #[test]
    fn only_the_messages_that_changed_are_measured_again() {
        assert_eq!(key_change(&keys("a b"), &keys("a b c d")), (2..2, 2));
        assert_eq!(key_change(&keys("c d"), &keys("a b c d")), (0..0, 2));
        assert_eq!(key_change(&keys("a b c"), &keys("a x y c")), (1..2, 2));
        assert_eq!(key_change(&keys("a a"), &keys("a a a")), (2..2, 1));
        assert_eq!(key_change(&keys("a b"), &keys("c")), (0..2, 1));
        assert_eq!(key_change(&keys(""), &keys("a")), (0..0, 1));
    }

    struct Rows(ListState, Pixels);

    impl Render for Rows {
        fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
            div().w(self.1).h(px(400.0)).child(
                list(self.0.clone(), |_, _, _| {
                    div().h(px(40.0)).into_any_element()
                })
                .size_full(),
            )
        }
    }

    #[gpui_kit::test]
    fn a_long_feed_says_how_long_it_is_before_it_is_drawn(cx: &mut TestAppContext) {
        let mut feed = Feed::new(1000);
        feed.take_items(1000, |index| index.to_string().into());
        let list = feed.list.clone();
        let (view, cx) = cx.add_window_view(|_, _| Rows(list, px(300.0)));
        for width in [px(300.0), px(500.0)] {
            view.update(cx, |rows, cx| {
                rows.1 = width;
                cx.notify();
            });
            cx.run_until_parked();
            feed.laid_out(true);
            assert!(feed.at_bottom, "it opens at its end");
            let length = feed.list.max_offset_for_scrollbar().y;
            assert!(
                length > px(900.0 * MESSAGE),
                "{length} at a width of {width}"
            );
        }
    }
}
