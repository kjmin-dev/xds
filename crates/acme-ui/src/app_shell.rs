//! Responsive application chrome composing top bar, sidebar, navigation rail, tab bar, drawer,
//! and main content slots.

use std::rc::Rc;

use gpui_kit::base::ElementExt as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::Drawer;
use crate::DrawerSide;
use crate::TextTone;
use crate::TextVariant;
use crate::base::ext::*;
use crate::color;
use crate::direction;
use crate::labels;
use crate::palette;
use crate::text;
use crate::theme;

/// How much room an [`AppShell`] has across: a phone's, a small tablet's, a large screen's.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum SizeClass {
    /// Under 600 points.
    Compact,
    /// Under 840 points.
    Medium,
    Expanded,
}

impl SizeClass {
    fn of(width: f32) -> Self {
        if width < 600.0 {
            Self::Compact
        } else if width < 840.0 {
            Self::Medium
        } else {
            Self::Expanded
        }
    }
}

/// The size class an [`AppShell`] shows: the one of its own width, or one the app gives.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash)]
pub enum AppShellSizeClass {
    #[default]
    Auto,
    Compact,
    Medium,
    Expanded,
}

impl AppShellSizeClass {
    const fn given(self) -> Option<SizeClass> {
        match self {
            Self::Auto => None,
            Self::Compact => Some(SizeClass::Compact),
            Self::Medium => Some(SizeClass::Medium),
            Self::Expanded => Some(SizeClass::Expanded),
        }
    }
}

/// Which navigations an app gave a shell.
#[derive(Debug, Clone, Copy, Default)]
#[expect(
    clippy::struct_excessive_bools,
    reason = "a slot each, which an app gives or does not"
)]
struct Given {
    sidebar: bool,
    rail: bool,
    tab_bar: bool,
    drawer: bool,
}

/// Which of the navigations an app gave a shell are where.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Parts {
    beside: Option<Beside>,
    tab_bar: bool,
    /// The drawer holds the sidebar there is no room for.
    sidebar_in_drawer: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Beside {
    Sidebar,
    Rail,
}

fn parts(class: SizeClass, given: Given) -> Parts {
    let sidebar = given.sidebar.then_some(Beside::Sidebar);
    let rail = given.rail.then_some(Beside::Rail);
    let beside = match class {
        SizeClass::Compact => {
            return Parts {
                beside: None,
                tab_bar: given.tab_bar,
                sidebar_in_drawer: given.sidebar && !given.tab_bar && !given.drawer,
            };
        }
        SizeClass::Medium => rail.or(sidebar),
        SizeClass::Expanded => sidebar.or(rail),
    };
    Parts {
        beside,
        // An app that has only a tab bar is not left without its navigation.
        tab_bar: given.tab_bar && beside.is_none(),
        sidebar_in_drawer: false,
    }
}

type SizeClassHandler = Rc<dyn Fn(SizeClass, &mut Window, &mut App)>;
type DrawerOpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// Top-level application layout shell. It shows the navigation that has room by its own width,
/// not the window's: the tab bar under the content of a compact shell, the navigation rail
/// beside that of a medium one, the sidebar beside that of an expanded one, and where it has not
/// got the one that fits best, the other. A compact shell with neither a tab bar nor a drawer
/// has its sidebar in the drawer. `.size_class` shows one whatever the width is.
///
/// The drawer opens over the window and keeps the focus. It does not close itself: `drawer_open`
/// decides, and `on_drawer_open_change` says when a press outside, its close button or Escape
/// asks for it.
#[derive(IntoElement)]
pub struct AppShell {
    id: ElementId,
    title: Option<SharedString>,
    top_bar: Option<AnyElement>,
    sidebar: Option<AnyElement>,
    navigation_rail: Option<AnyElement>,
    tab_bar: Option<AnyElement>,
    drawer: Option<AnyElement>,
    drawer_open: bool,
    on_drawer_open_change: Option<DrawerOpenChangeHandler>,
    size_class: AppShellSizeClass,
    on_size_class_change: Option<SizeClassHandler>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl AppShell {
    pub fn new(id: impl Into<ElementId>) -> Self {
        Self {
            id: id.into(),
            title: None,
            top_bar: None,
            sidebar: None,
            navigation_rail: None,
            tab_bar: None,
            drawer: None,
            drawer_open: false,
            on_drawer_open_change: None,
            size_class: AppShellSizeClass::Auto,
            on_size_class_change: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn top_bar(mut self, top_bar: impl IntoElement) -> Self {
        self.top_bar = Some(top_bar.into_any_element());
        self
    }

    pub fn sidebar(mut self, sidebar: impl IntoElement) -> Self {
        self.sidebar = Some(sidebar.into_any_element());
        self
    }

    pub fn navigation_rail(mut self, navigation_rail: impl IntoElement) -> Self {
        self.navigation_rail = Some(navigation_rail.into_any_element());
        self
    }

    pub fn tab_bar(mut self, tab_bar: impl IntoElement) -> Self {
        self.tab_bar = Some(tab_bar.into_any_element());
        self
    }

    pub fn drawer(mut self, drawer: impl IntoElement) -> Self {
        self.drawer = Some(drawer.into_any_element());
        self
    }

    pub const fn drawer_open(mut self, drawer_open: bool) -> Self {
        self.drawer_open = drawer_open;
        self
    }

    pub fn on_drawer_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_drawer_open_change = Some(Rc::new(handler));
        self
    }

    pub const fn size_class(mut self, size_class: AppShellSizeClass) -> Self {
        self.size_class = size_class;
        self
    }

    /// Called with the size class the shell first has, and with each it changes to.
    pub fn on_size_class_change(
        mut self,
        handler: impl Fn(SizeClass, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_size_class_change = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for AppShell {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for AppShell {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// What the shell keeps from frame to frame.
#[derive(Default)]
struct Measured {
    /// The size class of the width it was last laid out at.
    own: Option<SizeClass>,
    /// The size class the app was last told of.
    told: Option<SizeClass>,
}

impl RenderOnce for AppShell {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let navigation = labels(cx).navigation;

        let measured =
            window.use_keyed_state((self.id.clone(), "size"), cx, |_, _| Measured::default());
        let given = self.size_class.given();
        // Until it has been laid out, the class it has where it is as wide as its window.
        let class = given
            .or_else(|| measured.read(cx).own)
            .unwrap_or_else(|| SizeClass::of(window.viewport_size().width.into()));
        let parts = parts(
            class,
            Given {
                sidebar: self.sidebar.is_some(),
                rail: self.navigation_rail.is_some(),
                tab_bar: self.tab_bar.is_some(),
                drawer: self.drawer.is_some(),
            },
        );

        let line = px(t.border.width_thin);
        let titled = self.title.clone();
        let header = self
            .top_bar
            .or_else(|| {
                self.title.map(|title| {
                    div()
                        .px(px(t.space.s4))
                        .py(px(t.space.s3))
                        .child(
                            text(title)
                                .variant(TextVariant::Heading)
                                .tone(TextTone::Primary)
                                .heading_level(1),
                        )
                        .into_any_element()
                })
            })
            .map(|bar| {
                div()
                    .id((self.id.clone(), "header"))
                    .role(Role::Banner)
                    .flex_none()
                    .text_start_in(dir)
                    .border_b(line)
                    .border_color(color(c.border_default))
                    .bg(color(c.background_surface))
                    .child(bar)
            });

        let mut sidebar = self.sidebar;
        let beside = match parts.beside {
            Some(Beside::Sidebar) => sidebar.take().map(|sidebar| ("sidebar", sidebar)),
            Some(Beside::Rail) => self.navigation_rail.map(|rail| ("rail", rail)),
            None => None,
        }
        .map(|(part, navigation_part)| {
            div()
                .id((self.id.clone(), part))
                .role(Role::Navigation)
                .aria_label(navigation.clone())
                .flex_none()
                .border_end_in(dir, line)
                .border_color(color(c.border_default))
                .bg(color(c.background_surface))
                .child(navigation_part)
        });
        let body = div()
            .flex()
            .flex_row_in(dir)
            .flex_1()
            .min_h_0()
            .children(beside)
            .child(
                div()
                    // What the content keeps is kept under this name, whatever is beside it.
                    .id((self.id.clone(), "main"))
                    .role(Role::Main)
                    .flex_1()
                    .min_w_0()
                    .p(px(t.space.s4))
                    .children(self.children),
            );
        let footer = self.tab_bar.filter(|_| parts.tab_bar).map(|bar| {
            div()
                .id((self.id.clone(), "footer"))
                .role(Role::Navigation)
                .aria_label(navigation.clone())
                .flex_none()
                .border_t(line)
                .border_color(color(c.border_default))
                .bg(color(c.background_surface))
                .child(bar)
        });
        let in_drawer = self
            .drawer
            .or_else(|| sidebar.filter(|_| parts.sidebar_in_drawer));
        // Drawn while it is closed too, which is how it knows to give the focus back.
        let drawer = in_drawer.map(|content| {
            Drawer::new((self.id.clone(), "drawer"), navigation)
                .side(DrawerSide::Start)
                .open(self.drawer_open)
                // As wide as an open sidebar, in the padding of a drawer.
                .max_w(px(t.pointer.sidebar + t.space.s6 * 2.0))
                .when_some(self.on_drawer_open_change, |drawer, on_change| {
                    drawer.on_close(move |(), window, cx| on_change(false, window, cx))
                })
                .child(content)
        });

        let on_size_class_change = self.on_size_class_change;
        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .when_some(titled, |root, title| root.aria_label(title))
            .relative()
            .flex()
            .flex_col()
            .w_full()
            .rounded(px(t.radius.md))
            .border(line)
            .border_color(color(c.border_default))
            .bg(color(c.background_base))
            .overflow_hidden()
            .children(header)
            .child(body)
            .children(footer)
            .children(drawer)
            .on_prepaint(move |bounds, window, cx| {
                let own = SizeClass::of(bounds.size.width.into());
                let now = given.unwrap_or(own);
                let told = measured.update(cx, |measured, _| {
                    measured.own = Some(own);
                    measured.told.replace(now)
                });
                if now != class {
                    window.request_animation_frame();
                }
                if told != Some(now)
                    && let Some(on_change) = on_size_class_change.clone()
                {
                    // Once the frame is done: the app draws again for it.
                    window.defer(cx, move |window, cx| on_change(now, window, cx));
                }
            });

        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::{Beside, Given, SizeClass, parts};

    #[test]
    fn the_size_class_goes_by_the_width() {
        assert_eq!(SizeClass::of(599.9), SizeClass::Compact);
        assert_eq!(SizeClass::of(600.0), SizeClass::Medium);
        assert_eq!(SizeClass::of(839.9), SizeClass::Medium);
        assert_eq!(SizeClass::of(840.0), SizeClass::Expanded);
    }

    #[test]
    fn each_size_class_has_the_navigation_that_fits_it() {
        let beside = |class, sidebar, rail| {
            let given = Given {
                sidebar,
                rail,
                tab_bar: true,
                drawer: true,
            };
            parts(class, given).beside
        };
        assert_eq!(beside(SizeClass::Compact, true, true), None);
        assert_eq!(beside(SizeClass::Medium, true, true), Some(Beside::Rail));
        assert_eq!(
            beside(SizeClass::Medium, true, false),
            Some(Beside::Sidebar)
        );
        assert_eq!(
            beside(SizeClass::Expanded, true, true),
            Some(Beside::Sidebar)
        );
        assert_eq!(beside(SizeClass::Expanded, false, true), Some(Beside::Rail));

        let tabs = |class, sidebar| {
            let given = Given {
                sidebar,
                tab_bar: true,
                ..Given::default()
            };
            parts(class, given).tab_bar
        };
        assert!(tabs(SizeClass::Compact, true));
        assert!(!tabs(SizeClass::Medium, true));
        // The only navigation there is stays.
        assert!(tabs(SizeClass::Expanded, false));

        let in_drawer = |class, tab_bar, drawer| {
            let given = Given {
                sidebar: true,
                rail: false,
                tab_bar,
                drawer,
            };
            parts(class, given).sidebar_in_drawer
        };
        assert!(in_drawer(SizeClass::Compact, false, false));
        assert!(!in_drawer(SizeClass::Compact, true, false));
        assert!(!in_drawer(SizeClass::Compact, false, true));
        assert!(!in_drawer(SizeClass::Expanded, false, false));
    }
}
