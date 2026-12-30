//! [`BottomSheet`]: the panel that slides up over the screen for a short task or a set of
//! choices, and what [`Menu`](crate::Menu), [`Popover`](crate::Popover),
//! [`Select`](crate::Select), [`Combobox`](crate::Combobox),
//! [`ColorPicker`](crate::ColorPicker) and [`DateRangePicker`](crate::DateRangePicker) open in
//! where a finger presses them ([`Input::Touch`](crate::Input::Touch)): a surface of a few
//! lines beside a control leaves too little room for a finger, and the keyboard hides it as
//! soon as a field in it takes the focus.
//!
//! Built on `nsh_base::sheet`, which gives it the platform's own motion and gestures: it
//! closes on a tap outside, a drag down, Escape and the Android back button, keeps a screen
//! reader inside it, and rises with the software keyboard.

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::glass::{Surface, SurfaceExt as _};
use crate::components::media::{IconSize, icon};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, box_shadow, sizes, theme, token_color};

/// What a sheet is, apart from what it holds.
#[derive(Default)]
pub(crate) struct SheetOptions {
    /// Shown at its top, and what a screen reader calls the sheet.
    pub title: Option<SharedString>,
    /// Shown in place of the title, for one that changes while the sheet is open.
    pub heading: Option<AnyElement>,
    /// Hears Back and Escape before they close the sheet, and says whether it went back in it.
    pub back: Option<Rc<dyn Fn() -> bool>>,
    /// Names the action that closes it: `close` of the labels unless set.
    pub close_label: Option<SharedString>,
    pub surface: Surface,
    /// Takes the height of the screen whatever its content's, for a list that scrolls in it.
    pub tall: bool,
}

/// The share of the window's height a list in a sheet takes at most, so the page behind it
/// still shows and a tap outside still closes it.
pub(crate) const LIST_SHARE: f32 = 0.6;

/// The height of a sheet's list whose rows are `all` high together: all of them, up to
/// [`LIST_SHARE`] of the window, past which the list scrolls.
pub(crate) fn capped_height(all: f32) -> f32 {
    let row = sizes().list_row;
    let most = (window().height.0 * LIST_SHARE).max(row);
    all.clamp(row, most)
}

/// `content` as what a press opens something from: a view that takes the presses on it
/// itself. An app hands a menu or a popover a button as its trigger, and a button hears its
/// own presses and passes none on, so one left to take them would never open anything.
pub(crate) fn trigger(content: impl IntoElement) -> View {
    view().pointer_events(PointerEvents::BoxOnly).child(content)
}

/// What opens a sheet: `content`, which a press on it (a long press where `held`, as a context
/// menu's) passes to `open`. A screen reader hears that it opens something, and whether that
/// is showing.
pub(crate) fn opener(
    content: impl IntoElement,
    held: bool,
    expanded: impl Fn() -> bool + 'static,
    open: impl Fn() + 'static,
) -> View {
    let opener = trigger(content).accessibility_state(move || AccessibilityState {
        expanded: Some(expanded()),
        has_popup: true,
        ..AccessibilityState::default()
    });
    if held {
        opener.on_long_press(open)
    } else {
        opener.on_press(open)
    }
}

/// The title of a sheet.
pub(crate) fn heading(title: SharedString, surface: Surface) -> Text {
    text(title)
        .role(AccessibilityRole::Header)
        .typography(theme().typography.heading)
        .text_color(surface.foreground(token_color(|c| c.text_primary)))
}

/// One row of a sheet's list.
pub(crate) struct Row {
    pub label: SharedString,
    /// A line of help under the label.
    pub description: Option<SharedString>,
    pub icon: Option<tokens::Icon>,
    pub danger: bool,
    pub disabled: bool,
    /// It shows more rows, which a chevron at its end says.
    pub opens: bool,
    /// Names the row, for one that is shown again.
    pub place: Option<ElementRef>,
}

impl Row {
    pub(crate) const fn new(label: SharedString) -> Self {
        Self {
            label,
            description: None,
            icon: None,
            danger: false,
            disabled: false,
            opens: false,
            place: None,
        }
    }
}

/// A row of a sheet's list: as wide as the sheet and a list row tall, which is a touch target,
/// where a popup's rows are compact. `chosen` draws a check at its end while it holds, and
/// tells a screen reader the row is selected.
pub(crate) fn row(
    row: Row,
    chosen: Option<Rc<dyn Fn() -> bool>>,
    on_press: impl Fn() + 'static,
) -> AnyElement {
    let t = theme();
    let disabled = row.disabled;
    let text_color = if disabled {
        token_color(|c| c.menu_text_disabled)
    } else if row.danger {
        token_color(|c| c.menu_danger_text)
    } else {
        token_color(|c| c.menu_text)
    };
    let hover = if row.danger {
        token_color(|c| c.menu_danger_background_hover)
    } else {
        token_color(|c| c.menu_item_background_hover)
    };
    let pressed = if row.danger {
        hover
    } else {
        token_color(|c| c.menu_item_background_pressed)
    };
    let icon_color = if disabled || row.danger {
        text_color
    } else {
        token_color(|c| c.menu_icon)
    };
    let mut button = nsh_base::button()
        .disabled(disabled)
        .flex_row()
        .items_center()
        .gap(px(t.space.s3))
        .w_full()
        .min_h(px(sizes().list_row))
        .px(px(t.space.s2))
        .rounded(px(t.radius.md))
        .hover(move |st| st.bg(hover))
        .active(move |st| st.bg(pressed))
        .on_press(move |(): &()| {
            if !disabled {
                on_press();
            }
        });
    if let Some(chosen) = &chosen {
        let chosen = chosen.clone();
        button = button.selected(move || chosen());
    }
    if let Some(leading) = row.icon {
        button = button.child(
            icon(leading)
                .icon_size(IconSize::Md)
                // For the chevron of a way back.
                .directional(leading == tokens::Icon::ChevronLeft)
                .text_color(icon_color),
        );
    }
    let mut words = view().flex_col().flex_1().child(
        text(row.label)
            .typography(t.typography.body)
            .text_color(text_color),
    );
    if let Some(description) = row.description {
        words = words.child(
            text(description)
                .typography(t.typography.detail)
                .text_color(if disabled {
                    text_color
                } else {
                    token_color(|c| c.text_secondary)
                }),
        );
    }
    button = button.child(words);
    if let Some(place) = &row.place {
        button = button.element_ref(place);
    }
    if row.opens {
        button = button.expanded(Some(false)).has_popup(true).child(
            icon(tokens::Icon::ChevronRight)
                .icon_size(IconSize::Sm)
                .directional(true)
                .text_color(icon_color),
        );
    }
    if let Some(chosen) = chosen {
        button = button.child(when(
            move || chosen(),
            || {
                icon(tokens::Icon::Check)
                    .icon_size(IconSize::Md)
                    .text_color(token_color(|c| c.menu_icon))
                    .into_element()
            },
        ));
    }
    button.into_element()
}

/// A sheet over the page while `open` holds, with `content` under its title. `close` is
/// called when the person closes it: the caller owns `open`, and sets it there.
pub(crate) fn sheet(
    open: impl Fn() -> bool + 'static,
    close: Rc<dyn Fn()>,
    options: SheetOptions,
    content: impl IntoElement,
) -> AnyElement {
    let t = theme();
    let surface = options.surface;
    let close_label = options.close_label.unwrap_or_else(|| labels().close);
    let closed = close.clone();
    let back = options.back;

    // The handle says the sheet can be dragged, and is the one control a screen reader finds
    // for closing it: the backdrop a tap closes it on has no name of its own.
    let handle = nsh_base::button()
        .accessibility_label(Some(close_label))
        .hit_slop(EdgeInsets::all(px(t.space.s3)))
        .self_center()
        .w(px(t.space.s8 + t.space.s1))
        .h(px(t.space.s1))
        .rounded_full()
        .bg(token_color(|c| c.sheet_handle))
        .on_press(move |(): &()| close());

    let mut column = view()
        .flex_col()
        .gap(px(t.space.s3))
        .w_full()
        .px(px(t.space.s4))
        .pt(px(t.space.s2))
        // Above the home indicator, and the keyboard when a field in it has the focus.
        .pb_safe_area_plus(px(t.space.s4))
        .child(handle);
    if options.tall {
        column = column.flex_1();
    }
    if let Some(shown) = options.heading {
        column = column.child(shown);
    } else if let Some(title) = options.title.clone() {
        column = column.child(heading(title, surface));
    }
    column = column.child(content);

    let mut panel = nsh_base::sheet()
        .open(move || Some(open()))
        .close_on_swipe(true)
        .accessibility_label(options.title)
        .backdrop_style(|st| st.bg(token_color(|c| c.scrim)))
        .popup_style(move |st| {
            st.rounded_t(px(t.radius.xl))
                .shadow([box_shadow(t.shadow.overlay)])
                .surface(surface, token_color(|c| c.sheet_background), true)
        })
        .on_open_change(move |event: &nsh_base::SheetEvent| {
            if let nsh_base::SheetEvent::OpenChange(false, reason) = *event {
                let went = reason == nsh_base::OpenChangeReason::Cancel
                    && back.as_ref().is_some_and(|back| back());
                if !went {
                    closed();
                }
            }
        });
    if options.tall {
        panel = panel.detents(vec![SheetDetent::Large]);
    }
    panel.child(column).into_element()
}

/// A panel that slides up over the screen for a short task or a set of choices. Modal: it
/// closes on a tap outside, a drag down, Escape or the back button, each of which calls
/// `on_close`, where the app sets what it gave `open`.
pub struct BottomSheet {
    open: Reactive<bool>,
    title: Option<SharedString>,
    children: Vec<AnyElement>,
    surface: Surface,
    close_label: Option<SharedString>,
    on_close: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl BottomSheet {
    pub fn new() -> Self {
        Self {
            open: Reactive::Static(true),
            title: None,
            children: Vec::new(),
            surface: Surface::Solid,
            close_label: None,
            on_close: None,
            style: StyleRefinement::default(),
        }
    }

    /// Whether it shows: a signal or a closure slides it in and out as it changes, where a
    /// plain value only decides once.
    pub fn open(mut self, open: impl IntoReactive<bool>) -> Self {
        self.open = open.into_reactive();
        self
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub const fn surface(mut self, surface: Surface) -> Self {
        self.surface = surface;
        self
    }

    /// Names the action that closes it for a screen reader: `close` of the labels unless set.
    pub fn close_label(mut self, label: impl Into<SharedString>) -> Self {
        self.close_label = Some(label.into());
        self
    }

    pub fn on_close(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }
}

impl Default for BottomSheet {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(BottomSheet);

impl IntoElement for BottomSheet {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let open = self.open;
        let on_close = self.on_close;
        sheet(
            move || match &open {
                Reactive::Static(open) => *open,
                Reactive::Bound(open) => open(),
            },
            Rc::new(move || {
                if let Some(on_close) = &on_close {
                    on_close();
                }
            }),
            SheetOptions {
                title: self.title,
                close_label: self.close_label,
                surface: self.surface,
                ..SheetOptions::default()
            },
            apply_style(
                view()
                    .flex_col()
                    .gap(px(t.space.s3))
                    .w_full()
                    .children(self.children),
                self.style,
            ),
        )
    }
}
