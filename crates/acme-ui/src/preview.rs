//! The design preview: every token and every component, in one scrolling window.
//!
//! The desktop app opens it with `acme --design`. It is the desktop counterpart of the
//! `/design` route of the web and mobile apps, and shows the same things in the same order.
//!
//! Each section is a module of its own, with its fixtures, the state it keeps and the code that
//! draws it, so that a change to one section is a change to one file.

use std::cell::Cell;
use std::rc::Rc;
use std::str::FromStr;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::{
    App, AppContext as _, Bounds, Context, Div, InteractiveElement as _, IntoElement,
    ParentElement as _, Pixels, Render, ScrollHandle, SharedString,
    StatefulInteractiveElement as _, Styled as _, TitlebarOptions, Window, WindowBounds,
    WindowOptions, div, point, px, size,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::CustomButtonVariant;
use crate::Direction;
use crate::DirectionalExt as _;
use crate::TextVariant;
use crate::TypographyExt as _;
use crate::base::ext::*;
use crate::button;
use crate::color;
use crate::direction;
use crate::mode;
use crate::palette;
use crate::set_mode;
use crate::text;
use crate::theme;

mod accordion;
mod app_shell;
mod badges;
mod banners;
mod buttons;
mod card;
mod carousel;
mod checkbox_group;
mod chips;
mod color_picker;
mod colors;
mod controls;
mod conversation;
mod dialog;
mod drawer;
mod empty_state;
mod extended_components;
mod file_upload;
mod form_wizard;
mod hover_card;
mod icons;
mod kbd;
mod lightbox;
mod list;
mod media;
mod menu;
mod menubar;
mod navigation;
mod number_field;
mod pictures;
mod pin_input;
mod progress_ring;
mod prompt_input;
mod rating;
mod selection;
mod sidebar;
mod skeleton;
mod sortable_list;
mod space;
mod splitter;
mod steps;
mod tabs;
mod text_fields;
mod tier1;
mod tier2;
mod tier3;
mod tier4;
mod toast;
mod toggle_group;
mod tour;
mod tree_view;
mod typography;

/// An overlay the preview shows open from the start, for a script that takes screenshots and
/// cannot press anything: `acme --design --open menu`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PreviewOverlay {
    ColorPicker,
    HoverCard,
    Menu,
    Palette,
    Popover,
    Select,
    DatePicker,
    DateRange,
    Dialog,
    Drawer,
    Toast,
    Tooltip,
}

impl PreviewOverlay {
    pub const ALL: [Self; 12] = [
        Self::ColorPicker,
        Self::HoverCard,
        Self::Menu,
        Self::Palette,
        Self::Popover,
        Self::Select,
        Self::DatePicker,
        Self::DateRange,
        Self::Dialog,
        Self::Drawer,
        Self::Toast,
        Self::Tooltip,
    ];

    /// The overlay's name, as `--open` and the web's `?open=` take it.
    pub const fn name(self) -> &'static str {
        match self {
            Self::ColorPicker => "colorpicker",
            Self::HoverCard => "hovercard",
            Self::Menu => "menu",
            Self::Palette => "palette",
            Self::Popover => "popover",
            Self::Select => "select",
            Self::DatePicker => "datepicker",
            Self::DateRange => "daterange",
            Self::Dialog => "dialog",
            Self::Drawer => "drawer",
            Self::Toast => "toast",
            Self::Tooltip => "tooltip",
        }
    }
}

impl FromStr for PreviewOverlay {
    type Err = String;

    fn from_str(name: &str) -> Result<Self, Self::Err> {
        Self::ALL
            .into_iter()
            .find(|overlay| overlay.name() == name)
            .ok_or_else(|| {
                format!(
                    "there is no overlay called `{name}`: use menu, palette, popover, select, \
                 datepicker, daterange, dialog, toast or tooltip"
                )
            })
    }
}

pub struct DesignPreview {
    // What the sections keep between frames, one field each. Sorted, so that two sections added
    // at once are added on lines of their own.
    // keep-sorted start
    accent: SharedString,
    accordion: accordion::State,
    app_shell: app_shell::State,
    banners: banners::State,
    buttons: buttons::State,
    card: card::State,
    checkbox_group: checkbox_group::State,
    chips: chips::State,
    controls: controls::State,
    conversation: conversation::State,
    dialog: dialog::State,
    drawer: drawer::State,
    file_upload: file_upload::State,
    form_wizard: form_wizard::State,
    lightbox: lightbox::State,
    list: list::State,
    media: media::State,
    menu: menu::State,
    menubar: menubar::State,
    navigation: navigation::State,
    number_field: number_field::State,
    palette_open: bool,
    pin_input: pin_input::State,
    prompt_input: prompt_input::State,
    selection: selection::State,
    sidebar: sidebar::State,
    sortable_list: sortable_list::State,
    splitter: splitter::State,
    steps: steps::State,
    tabs: tabs::State,
    text_fields: text_fields::State,
    toast: toast::State,
    toggle_group: toggle_group::State,
    tour: tour::State,
    tree_view: tree_view::State,
    // keep-sorted end
    pictures: pictures::Pictures,
    /// The overlay a script asked to see open. See `open_scripted`.
    overlay: Option<PreviewOverlay>,
    /// Optional section key (`--section <name>`) to scroll into view when the preview opens.
    section: Option<SharedString>,
    /// How far down the page the control of that overlay was drawn, for a script that did not
    /// say where to scroll: the preview starts there, so that the overlay is in the window.
    overlay_top: Rc<Cell<Option<Pixels>>>,
    find_overlay: bool,
    overlay_scrolled_to: Option<Pixels>,
    /// Where to scroll to once the page has been laid out. See `open_scrolled`.
    start_at: Option<f32>,
    /// Held here because the position GPUI keeps for an untracked scroll area jumped when
    /// something in the page was clicked.
    scroll: ScrollHandle,
    /// Project-defined custom Button/IconButton variants shown in the Buttons section.
    extra_button_variants: &'static [&'static CustomButtonVariant],
}

impl DesignPreview {
    pub fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        Self {
            // keep-sorted start
            accent: "#3366CC".into(),
            accordion: accordion::State::default(),
            app_shell: app_shell::State::default(),
            banners: banners::State::default(),
            buttons: buttons::State::default(),
            card: card::State::default(),
            checkbox_group: checkbox_group::State::default(),
            chips: chips::State::default(),
            controls: controls::State::default(),
            conversation: conversation::State::default(),
            dialog: dialog::State::new(window, cx),
            drawer: drawer::State::default(),
            file_upload: file_upload::State::default(),
            form_wizard: form_wizard::State::default(),
            lightbox: lightbox::State::default(),
            list: list::State::default(),
            media: media::State::default(),
            menu: menu::State::default(),
            menubar: menubar::State::default(),
            navigation: navigation::State::default(),
            number_field: number_field::State::default(),
            palette_open: false,
            pin_input: pin_input::State::default(),
            prompt_input: prompt_input::State::default(),
            selection: selection::State::default(),
            sidebar: sidebar::State::default(),
            sortable_list: sortable_list::State::default(),
            splitter: splitter::State::default(),
            steps: steps::State::default(),
            tabs: tabs::State::default(),
            text_fields: text_fields::State::new(window, cx),
            toast: toast::State::default(),
            toggle_group: toggle_group::State::default(),
            tour: tour::State::default(),
            tree_view: tree_view::State::default(),
            // keep-sorted end
            pictures: pictures::Pictures::new(theme(cx)),
            overlay: None,
            section: None,
            overlay_top: Rc::new(Cell::new(None)),
            find_overlay: false,
            overlay_scrolled_to: None,
            start_at: None,
            scroll: ScrollHandle::new(),
            extra_button_variants: &[],
        }
    }

    /// Shows project-defined custom button variants in the Buttons section.
    pub const fn with_extra_button_variants(
        mut self,
        variants: &'static [&'static CustomButtonVariant],
    ) -> Self {
        self.extra_button_variants = variants;
        self
    }

    /// Opens the preview in a window of its own.
    pub fn open(cx: &mut App) {
        Self::open_scripted(0.0, None, cx);
    }

    /// Opens the preview already scrolled `offset` pixels down. A script that takes
    /// screenshots cannot scroll, so it asks for the part it wants.
    pub fn open_scrolled(offset: f32, cx: &mut App) {
        Self::open_scripted(offset, None, cx);
    }

    /// Opens the preview scrolled `offset` pixels down, with `overlay` open. A menu, a select's
    /// list and a tooltip open beside their control, so without an offset the preview starts at
    /// that control. A toast opened this way stays until it is closed, so a capture does not race
    /// its timer.
    ///
    /// # Panics
    ///
    /// When the window cannot open.
    pub fn open_scripted(offset: f32, overlay: Option<PreviewOverlay>, cx: &mut App) {
        Self::open_scripted_section(offset, overlay, None, cx);
    }

    /// Opens the preview scrolled `offset` pixels down, optionally jumping to a named `section`
    /// (kebab-case key such as `buttons`, `controls`, `menu`, `dialog`) and/or opening `overlay`.
    ///
    /// # Panics
    ///
    /// When the window cannot open.
    pub fn open_scripted_section(
        offset: f32,
        overlay: Option<PreviewOverlay>,
        section: Option<String>,
        cx: &mut App,
    ) {
        let options = WindowOptions {
            window_bounds: Some(WindowBounds::Windowed(Bounds::centered(
                None,
                size(px(960.0), px(820.0)),
                cx,
            ))),
            titlebar: Some(TitlebarOptions {
                title: Some("Acme — Design preview".into()),
                ..Default::default()
            }),
            ..Default::default()
        };
        gpui_kit::open_window(options, cx, |window, cx| {
            cx.new(|cx| {
                let mut preview = Self::scripted(offset, overlay, window, cx);
                if let Some(name) = section {
                    preview.section = Some(name.into());
                    if preview.start_at.is_none() && !preview.find_overlay {
                        preview.find_overlay = true;
                    }
                }
                preview
            })
        })
        .expect("the design preview window could not open");
        cx.activate(true);
    }

    /// The preview as [`open_scripted`](Self::open_scripted) shows it, for a window the caller
    /// opens: a program that draws the preview off screen.
    pub fn scripted(
        offset: f32,
        overlay: Option<PreviewOverlay>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> Self {
        let mut preview = Self::new(window, cx);
        preview.start_at = (offset > 0.0).then_some(offset);
        preview.overlay = overlay;
        preview.drawer.open = overlay == Some(PreviewOverlay::Drawer);
        preview.dialog.confirming = overlay == Some(PreviewOverlay::Dialog);
        preview.menu.sharing = overlay == Some(PreviewOverlay::Popover);
        preview.toast.open = overlay == Some(PreviewOverlay::Toast);
        preview.palette_open = overlay == Some(PreviewOverlay::Palette);
        preview.find_overlay = preview.start_at.is_none()
            && matches!(
                overlay,
                Some(
                    PreviewOverlay::ColorPicker
                        | PreviewOverlay::HoverCard
                        | PreviewOverlay::Menu
                        | PreviewOverlay::Popover
                        | PreviewOverlay::Select
                        | PreviewOverlay::DatePicker
                        | PreviewOverlay::DateRange
                        | PreviewOverlay::Tooltip
                )
            );
        preview
    }

    /// Scrolls the page `offset` pixels down, once it has been laid out.
    pub fn scroll_to(&mut self, offset: f32, cx: &mut Context<Self>) {
        self.start_at = Some(offset);
        cx.notify();
    }

    /// How far the page scrolls, once it has been laid out: zero before then.
    pub fn scroll_height(&self) -> Pixels {
        self.scroll.max_offset().y
    }

    /// Notes how far down the page `element` is drawn, when it is the control of the overlay
    /// a script asked for.
    fn mark_overlay(&self, overlay: PreviewOverlay, element: Div) -> Div {
        if self.overlay != Some(overlay) {
            return element;
        }
        let top = self.overlay_top.clone();
        let scroll = self.scroll.clone();
        element.on_prepaint(move |bounds, _, _| {
            top.set(Some(
                bounds.top() - scroll.bounds().top() - scroll.offset().y,
            ));
        })
    }

    /// Notes how far down the page a named section sits when `--section <key>` was requested.
    fn mark_section(&self, key: &'static str, element: Div) -> Div {
        if self.overlay.is_some() || self.section.as_deref() != Some(key) {
            return element;
        }
        let top = self.overlay_top.clone();
        let scroll = self.scroll.clone();
        element.on_prepaint(move |bounds, _, _| {
            top.set(Some(
                bounds.top() - scroll.bounds().top() - scroll.offset().y,
            ));
        })
    }
}

/// What every section draws with, read once a frame.
#[derive(Clone, Copy)]
struct Look {
    t: &'static tokens::Theme,
    dir: Direction,
    colors: &'static tokens::Colors,
    /// The color of the labels and captions beside the components.
    secondary: tokens::Color,
}

fn row(t: &tokens::Theme, dir: Direction) -> Div {
    div()
        .flex()
        .flex_row_in(dir)
        .flex_wrap()
        .items_center()
        .gap(px(t.space.s3))
}

fn column(t: &tokens::Theme) -> Div {
    div().flex().flex_col().gap(px(t.space.s2))
}

fn section(title: &'static str, t: &tokens::Theme) -> Div {
    div()
        .flex()
        .flex_col()
        .gap(px(t.space.s4))
        .child(text(title).variant(TextVariant::Title).heading_level(2))
}

/// A row with its name at the start, as in a specification sheet.
fn labelled(
    label: impl Into<SharedString>,
    secondary: tokens::Color,
    t: &tokens::Theme,
    dir: Direction,
) -> Div {
    row(t, dir).child(
        div()
            .flex_none()
            .w(px(120.0))
            .typography(t.typography.detail)
            .text_color(color(secondary))
            .child(label.into()),
    )
}

impl Render for DesignPreview {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        if self.find_overlay {
            // The first frames can be laid out before the window has its size, with the
            // control further down than it ends up, so the page follows the control until two
            // frames agree on where it is.
            match (self.overlay_top.get(), self.overlay_scrolled_to) {
                (Some(top), Some(scrolled_to)) if (top - scrolled_to).abs() < px(1.0) => {
                    self.find_overlay = false;
                }
                (Some(top), _) => {
                    self.overlay_scrolled_to = Some(top);
                    // Some room above the control, which a tooltip on top of it needs.
                    self.start_at = Some((f32::from(top) - t.space.s16).max(0.0));
                    window.request_animation_frame();
                }
                (None, _) => window.request_animation_frame(),
            }
        }
        // The page has no height until it has been drawn once, and a scroll position set before
        // then is clamped to the top. So wait for a frame that knows how far it can scroll.
        if let Some(offset) = self.start_at {
            if self.scroll.max_offset().y > px(0.0) {
                self.scroll.set_offset(point(px(0.0), px(-offset)));
                self.start_at = None;
            } else {
                window.request_animation_frame();
            }
        }
        let colors = palette(cx);
        let look = Look {
            t,
            dir,
            colors,
            secondary: colors.text_secondary,
        };
        let dark = mode(cx) == tokens::Mode::Dark;

        let header = row(t, dir)
            .justify_between()
            .child(
                text("Acme design system")
                    .variant(TextVariant::Display)
                    .heading_level(1),
            )
            .child(
                button("toggle-mode", if dark { "Light mode" } else { "Dark mode" })
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .on_click(move |_, _, cx| {
                        let next = if dark {
                            tokens::Mode::Light
                        } else {
                            tokens::Mode::Dark
                        };
                        set_mode(next, cx);
                        cx.refresh_windows();
                    }),
            );

        // The sections in the order of the web's and the mobile apps' previews.
        let this = &*self;
        let page = div()
            .flex()
            .flex_col()
            .gap(px(t.space.s12))
            .p(px(t.space.s6))
            .child(header)
            .child(this.mark_section("colors", colors::render(look)))
            .child(this.mark_section("typography", typography::render(look)))
            .child(this.mark_section("space", space::render(look)))
            .child(this.mark_section("icons", icons::render(look)))
            .child(this.mark_section("buttons", buttons::render(this, look, cx)))
            .child(this.mark_section("text-fields", text_fields::render(this, look, cx)))
            .child(this.mark_section("controls", controls::render(this, look, cx)))
            .child(this.mark_section("checkbox-group", checkbox_group::render(this, look, cx)))
            .child(this.mark_section("toggle-group", toggle_group::render(this, look, cx)))
            .child(this.mark_section("number-field", number_field::render(this, look, cx)))
            .child(this.mark_section("pin-input", pin_input::render(this, look, cx)))
            .child(this.mark_section("file-upload", file_upload::render(this, look, cx)))
            .child(this.mark_section("steps", steps::render(this, look, cx)))
            .child(this.mark_section("rating", rating::render(look)))
            .child(this.mark_section("color-picker", color_picker::render(this, look, cx)))
            .child(this.mark_section("carousel", carousel::render(look)))
            .child(this.mark_section("progress-ring", progress_ring::render(look)))
            .child(this.mark_section("drawer", drawer::render(this, look, cx)))
            .child(this.mark_section("selection", selection::render(this, look, cx)))
            .child(this.mark_section("chips", chips::render(this, look, cx)))
            .child(this.mark_section("tabs", tabs::render(this, look, cx)))
            .child(this.mark_section("navigation", navigation::render(this, look, cx)))
            .child(this.mark_section("badges", badges::render(look)))
            .child(this.mark_section("banners", banners::render(this, look, cx)))
            .child(this.mark_section("card", card::render(this, look, cx)))
            .child(this.mark_section("list", list::render(this, look, cx)))
            .child(this.mark_section("kbd", kbd::render(look)))
            .child(this.mark_section("hover-card", hover_card::render(this, look)))
            .child(this.mark_section("tree-view", tree_view::render(this, look, cx)))
            .child(this.mark_section("splitter", splitter::render(this, look, cx)))
            .child(this.mark_section("menu", menu::render(this, look, cx)))
            .child(this.mark_section("dialog", dialog::render(this, look, cx)))
            .child(this.mark_section("extended-components", extended_components::render(this, cx)))
            .child(this.mark_section("tier1", tier1::render(look, cx)))
            .child(this.mark_section("tier2", tier2::render(look, cx)))
            .child(this.mark_section("tier3", tier3::render(this, look, cx)))
            .child(this.mark_section("tier4", tier4::render(this, look, cx)))
            .child(this.mark_section("toast", toast::render(this, look, cx)))
            .child(this.mark_section("skeleton", skeleton::render(look, cx)))
            .child(this.mark_section("media", media::render(this, look, cx)))
            .child(this.mark_section("empty-state", empty_state::render(look, cx)))
            .child(this.mark_section("accordion", accordion::render(this, look, cx)))
            .child(this.mark_section("sidebar", sidebar::render(this, look, cx)));

        div()
            .relative()
            .size_full()
            .bg(color(colors.background_base))
            .text_color(color(colors.text_primary))
            .text_start_in(dir)
            .child(
                div()
                    .id("design-preview")
                    .size_full()
                    .overflow_y_scroll()
                    .track_scroll(&self.scroll)
                    .child(page),
            )
            .vertical_scrollbar(&self.scroll)
    }
}

#[cfg(test)]
mod tests {
    use super::PreviewOverlay;

    #[test]
    fn an_overlay_is_named_as_on_the_web() {
        assert_eq!("menu".parse(), Ok(PreviewOverlay::Menu));
        assert_eq!("palette".parse(), Ok(PreviewOverlay::Palette));
        assert_eq!("popover".parse(), Ok(PreviewOverlay::Popover));
        assert_eq!("select".parse(), Ok(PreviewOverlay::Select));
        assert_eq!("datepicker".parse(), Ok(PreviewOverlay::DatePicker));
        assert_eq!("daterange".parse(), Ok(PreviewOverlay::DateRange));
        assert_eq!("dialog".parse(), Ok(PreviewOverlay::Dialog));
        assert_eq!("toast".parse(), Ok(PreviewOverlay::Toast));
        assert_eq!("tooltip".parse(), Ok(PreviewOverlay::Tooltip));
        "sheet".parse::<PreviewOverlay>().unwrap_err();
    }
}
