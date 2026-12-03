use acme_tokens as tokens;
use gpui_kit::base::{Root, RootPlugin};
use gpui_kit::component::{Theme, ThemeMode};
use gpui_kit::{
    App, Context, Empty, Font, FontWeight, Global, Hsla, IntoElement, Render, Rgba, SharedString,
    Styled, Subscription, Window, WindowAppearance, font as font_family, px,
};

/// GPUI's name for the platform's UI font, San Francisco on macOS. GPUI Component draws in it
/// unless told otherwise.
const SYSTEM_UI_FONT: &str = ".SystemUIFont";

/// The theme the components draw with, registered with the app by [`init`] and [`set_theme`].
///
/// GPUI has no context that reaches a part of the window and the overlays opened from it, so a
/// theme applies to the whole app, as GPUI Component's own theme does.
struct Registered {
    theme: &'static tokens::Theme,
    /// The family the components draw text in: the first of the theme's list that GPUI draws
    /// itself. GPUI takes one family, not a CSS list, and when that family is missing it draws
    /// its own fallback (Helvetica on macOS) at regular weight, whatever weight was asked for. So
    /// the list is walked once, as a browser does, when the theme is registered.
    family: SharedString,
    /// Whether the color mode follows OS window appearance changes. Starts `true` at [`init`] and
    /// turns `false` once the app overrides the mode with [`set_mode`].
    follow_system: bool,
}

impl Global for Registered {}

/// Converts a token color into GPUI's color type.
pub fn color(color: tokens::Color) -> Hsla {
    Rgba {
        r: f32::from(color.r) / 255.0,
        g: f32::from(color.g) / 255.0,
        b: f32::from(color.b) / 255.0,
        a: color.a,
    }
    .into()
}

/// The UI typeface of the theme in effect, at a token weight.
pub fn font(weight: f32, cx: &App) -> Font {
    Font {
        weight: gpui_weight(weight),
        ..font_family(font_family_name(cx))
    }
}

/// Applies a text role: size, weight and line height together. GPUI's `TextStyle` has no letter
/// spacing property, so `style.letter_spacing` cannot be applied here.
pub trait TypographyExt: Styled + Sized {
    fn typography(self, style: tokens::Typography) -> Self {
        self.text_size(px(style.size))
            .font_weight(gpui_weight(style.weight))
            .line_height(px(style.line_height_px()))
    }
}

impl<T: Styled> TypographyExt for T {}

fn font_family_name(cx: &App) -> SharedString {
    cx.try_global::<Registered>().map_or_else(
        || SYSTEM_UI_FONT.into(),
        |registered| registered.family.clone(),
    )
}

/// The weight to ask GPUI for to draw a token weight.
///
/// On Apple platforms GPUI rates a face by Core Text's weight, converted with a table that puts
/// Medium at 530 rather than 500. For 500 it tries lighter faces first, as CSS matching does, so
/// Medium would draw as Regular. A request just above 500 draws Medium, which is what a browser
/// draws for 500. Regular, Semibold and Bold convert exactly.
fn gpui_weight(weight: f32) -> FontWeight {
    if cfg!(target_vendor = "apple") && weight == FontWeight::MEDIUM.0 {
        FontWeight(FontWeight::MEDIUM.0 + 1.0)
    } else {
        FontWeight(weight)
    }
}

const fn mode_for_appearance(appearance: WindowAppearance) -> tokens::Mode {
    match appearance {
        WindowAppearance::Dark | WindowAppearance::VibrantDark => tokens::Mode::Dark,
        WindowAppearance::Light | WindowAppearance::VibrantLight => tokens::Mode::Light,
    }
}

/// Watches each window's OS appearance while the app has not overridden the mode with [`set_mode`].
struct AppearancePlugin {
    _subscription: Subscription,
}

impl AppearancePlugin {
    fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let subscription = cx.observe_window_appearance(window, |_, window, cx| {
            follow_appearance(window.appearance(), cx);
        });
        Self {
            _subscription: subscription,
        }
    }
}

/// Takes the OS appearance as the color mode, unless the app chose one with [`set_mode`].
fn follow_appearance(appearance: WindowAppearance, cx: &mut App) {
    let follow = cx
        .try_global::<Registered>()
        .is_some_and(|registered| registered.follow_system);
    let next = mode_for_appearance(appearance);
    if follow && next != mode(cx) {
        apply_mode(next, cx);
    }
}

impl Render for AppearancePlugin {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        Empty
    }
}

impl RootPlugin for AppearancePlugin {}

/// Sets up GPUI Component and registers the default theme, which it applies to GPUI
/// Component's theme as well. Call once, before opening any window. The app starts in the
/// system's appearance and tracks OS appearance changes until [`set_mode`] overrides it;
/// [`set_theme`] registers another theme.
pub fn init(cx: &mut App) {
    gpui_kit::init(cx);
    register(&tokens::DEFAULT_THEME, true, cx);
    apply_mode(mode_for_appearance(cx.window_appearance()), cx);
    Root::register_plugin::<AppearancePlugin>(cx, AppearancePlugin::new);
}

/// Registers `theme` with the app, after [`init`]: every component draws with it from the next
/// frame on, in the color mode in effect. A theme is a constant, such as a preset or what
/// `xds export-theme --format gpui` writes, so it lives as long as the app; one made while the
/// app runs is given a static place with `Box::leak` once.
pub fn set_theme(theme: &'static tokens::Theme, cx: &mut App) {
    let follow_system = cx
        .try_global::<Registered>()
        .is_none_or(|registered| registered.follow_system);
    register(theme, follow_system, cx);
    apply_mode(mode(cx), cx);
}

fn register(theme: &'static tokens::Theme, follow_system: bool, cx: &mut App) {
    let family = first_drawn(theme.font.family_sans, |family| draws(cx, family)).into();
    cx.set_global(Registered {
        theme,
        family,
        follow_system,
    });
}

/// The theme the components draw with: the registered one, or the default before [`init`].
pub fn theme(cx: &App) -> &'static tokens::Theme {
    cx.try_global::<Registered>()
        .map_or(&tokens::DEFAULT_THEME, |registered| registered.theme)
}

/// The first family of a CSS `font-family` list that `draws` says GPUI draws itself, under
/// GPUI's name. CSS's names for the platform's UI font become GPUI's, and CSS's generic families,
/// which name no font, are passed over. When none is drawn, the platform's UI font is.
fn first_drawn(families: &[&'static str], draws: impl Fn(&str) -> bool) -> &'static str {
    families
        .iter()
        .filter_map(|&family| match family {
            "-apple-system" | "BlinkMacSystemFont" | "system-ui" | "ui-sans-serif" => {
                Some(SYSTEM_UI_FONT)
            }
            "sans-serif" | "serif" | "monospace" | "cursive" | "fantasy" | "ui-serif"
            | "ui-monospace" | "ui-rounded" | "math" | "emoji" | "fangsong" => None,
            family => Some(family),
        })
        .find(|&family| draws(family))
        .unwrap_or(SYSTEM_UI_FONT)
}

/// Whether GPUI draws `family` itself rather than its fallback. A missing family resolves to the
/// fallback's font, which the text system then names by the fallback's family.
fn draws(cx: &App, family: &str) -> bool {
    let text_system = cx.text_system();
    let id = text_system.resolve_font(&font_family(family.to_owned()));
    text_system
        .get_font_for_id(id)
        .is_some_and(|font| font.family == *family)
}

/// The color mode the components draw in.
pub fn mode(cx: &App) -> tokens::Mode {
    if Theme::global(cx).is_dark() {
        tokens::Mode::Dark
    } else {
        tokens::Mode::Light
    }
}

/// The color tokens of the theme in effect, for the current mode.
pub fn palette(cx: &App) -> &'static tokens::Colors {
    theme(cx).colors(mode(cx))
}

/// Switches every component to light or dark, stops tracking OS appearance changes, and redraws
/// the windows.
pub fn set_mode(mode: tokens::Mode, cx: &mut App) {
    if cx.has_global::<Registered>() {
        cx.global_mut::<Registered>().follow_system = false;
    }
    apply_mode(mode, cx);
}

fn apply_mode(mode: tokens::Mode, cx: &mut App) {
    let theme_mode = match mode {
        tokens::Mode::Light => ThemeMode::Light,
        tokens::Mode::Dark => ThemeMode::Dark,
    };
    Theme::change(theme_mode, None, cx);

    let registered = theme(cx);
    let c = registered.colors(mode);
    let family = font_family_name(cx);
    let theme = Theme::global_mut(cx);

    // GPUI Component paints this color under every window's root. Each view paints its own
    // background instead, so a window with a translucent or blurred backdrop keeps it.
    theme.tokens.background = gpui_kit::gpui::transparent_black().into();
    // A scrollbar lies over whatever surface scrolls, so its track takes that surface's color
    // by having none of its own.
    theme.scrollbar = gpui_kit::gpui::transparent_black();
    theme.tokens.scrollbar = theme.scrollbar.into();

    theme.font_family = family;
    theme.font_size = px(registered.typography.body.size);
    theme.radius = px(registered.radius.md);
    theme.radius_lg = px(registered.radius.lg);

    // GPUI Component keeps every color twice: as a plain color, and in `tokens` as a paint,
    // which is what most components draw with. Both are set, so nothing reads a stale default.
    macro_rules! paint {
        ($($field:ident = $token:expr;)+) => {$(
            let value = color($token);
            theme.$field = value;
            theme.tokens.$field = value.into();
        )+};
    }
    paint! {
        // Text and lines.
        foreground = c.text_primary;
        muted = c.control_default;
        muted_foreground = c.text_secondary;
        border = c.border_default;
        input = c.field_border;
        ring = c.border_focus;
        caret = c.text_primary;
        link = c.text_accent;
        link_hover = c.text_accent;
        link_active = c.text_accent;
        popover = c.background_raised;
        popover_foreground = c.text_primary;

        // Buttons, under both of the names GPUI Component has for each role.
        primary = c.button_primary_background;
        primary_hover = c.button_primary_background_hover;
        primary_active = c.button_primary_background_pressed;
        primary_foreground = c.button_primary_text;
        button_primary = c.button_primary_background;
        button_primary_hover = c.button_primary_background_hover;
        button_primary_active = c.button_primary_background_pressed;
        button_primary_foreground = c.button_primary_text;

        secondary = c.button_secondary_background;
        secondary_hover = c.button_secondary_background_hover;
        secondary_active = c.button_secondary_background_pressed;
        secondary_foreground = c.button_secondary_text;
        button_secondary = c.button_secondary_background;
        button_secondary_hover = c.button_secondary_background_hover;
        button_secondary_active = c.button_secondary_background_pressed;
        button_secondary_foreground = c.button_secondary_text;

        danger = c.button_danger_background;
        danger_hover = c.button_danger_background_hover;
        danger_active = c.button_danger_background_pressed;
        danger_foreground = c.button_danger_text;
        button_danger = c.button_danger_background;
        button_danger_hover = c.button_danger_background_hover;
        button_danger_active = c.button_danger_background_pressed;
        button_danger_foreground = c.button_danger_text;

        // What a ghost button and a hovered list row fill with.
        accent = c.button_ghost_background_hover;
        accent_foreground = c.button_ghost_text;

        // The switch and the checkbox. A checked checkbox takes `primary`, set above.
        switch = c.switch_track;
        switch_thumb = c.switch_thumb;

        success = c.status_success;
        success_foreground = c.background_base;
        warning = c.status_warning;
        warning_foreground = c.background_base;
        info = c.status_info;
        info_foreground = c.background_base;

        // The scrollbar's thumb: an interface part, so it stands 3:1 from every surface at
        // rest, and darkens to a text color under the pointer and while it is dragged.
        scrollbar_thumb = c.border_strong;
        scrollbar_thumb_hover = c.text_secondary;
    }
    // GPUI Component keeps a third copy of its theme for what its base layer draws: the
    // scrollbar, the resize handles and its text views. `Theme::change` made that copy from
    // GPUI Component's own colors, before the tokens went in above, so it is made again.
    Theme::sync_base(cx);
    cx.refresh_windows();
}

#[cfg(test)]
mod tests {
    use acme_tokens as tokens;
    use gpui_kit::TestAppContext;
    use gpui_kit::base::Theme as BaseTheme;
    use gpui_kit::component::Theme;
    use gpui_kit::component::scroll::ScrollbarMode;

    use super::{
        SYSTEM_UI_FONT, color, first_drawn, follow_appearance, gpui_weight, init, mode, set_mode,
        set_theme,
    };

    #[gpui_kit::test]
    fn appearance_changes_follow_the_system_until_set_mode_overrides_it(cx: &mut TestAppContext) {
        use gpui_kit::WindowAppearance;

        cx.update(|cx| {
            init(cx);
            follow_appearance(WindowAppearance::Dark, cx);
            assert_eq!(mode(cx), tokens::Mode::Dark);

            set_theme(&tokens::DEFAULT_THEME, cx);
            follow_appearance(WindowAppearance::Light, cx);
            assert_eq!(mode(cx), tokens::Mode::Light);

            set_mode(tokens::Mode::Light, cx);
            follow_appearance(WindowAppearance::Dark, cx);
            assert_eq!(mode(cx), tokens::Mode::Light);
        });
    }

    /// GPUI Component draws the scrollbar, the resize handles and its text views from a copy of
    /// its theme that only it writes. That copy has to follow the tokens too, in both modes.
    #[gpui_kit::test]
    fn the_copy_gpui_component_keeps_of_its_theme_takes_the_tokens(cx: &mut TestAppContext) {
        cx.update(|cx| {
            init(cx);
            for mode in [tokens::Mode::Light, tokens::Mode::Dark] {
                set_mode(mode, cx);
                let c = tokens::DEFAULT_THEME.colors(mode);
                let base = BaseTheme::global(cx);
                assert_eq!(base.tokens.colors.foreground, color(c.text_primary));
                assert_eq!(base.tokens.colors.border, color(c.border_default));
                assert_eq!(base.resizable.handle, Some(color(c.border_default)));

                let theme = Theme::global(cx);
                assert_eq!(theme.scrollbar_thumb, color(c.border_strong));
                assert_eq!(theme.scrollbar_thumb_hover, color(c.text_secondary));
            }
        });
    }

    /// When scrollbars show is the app's choice, or the system's. A change of mode or of theme
    /// leaves it alone.
    #[gpui_kit::test]
    fn a_change_of_mode_keeps_when_scrollbars_show(cx: &mut TestAppContext) {
        cx.update(|cx| {
            init(cx);
            Theme::set_scrollbar_mode(ScrollbarMode::Always, cx);
            set_mode(tokens::Mode::Dark, cx);
            set_theme(&tokens::DEFAULT_THEME, cx);
            assert_eq!(Theme::global(cx).scrollbar_mode, ScrollbarMode::Always);
            assert_eq!(
                BaseTheme::global(cx).scrollbar.mode(),
                ScrollbarMode::Always
            );
        });
    }

    const FAMILIES: &[&str] = &[
        "Pretendard Variable",
        "Pretendard",
        "-apple-system",
        "system-ui",
        "Helvetica Neue",
        "sans-serif",
    ];

    #[test]
    fn takes_the_first_family_gpui_draws() {
        let drawn = |family: &str| family == "Pretendard" || family == "Helvetica Neue";
        assert_eq!(first_drawn(FAMILIES, drawn), "Pretendard");
        assert_eq!(
            first_drawn(FAMILIES, |family| family == "Helvetica Neue"),
            "Helvetica Neue"
        );
    }

    #[test]
    fn names_the_platform_font_as_gpui_does() {
        let drawn = |family: &str| family == SYSTEM_UI_FONT || family == "Helvetica Neue";
        assert_eq!(first_drawn(FAMILIES, drawn), SYSTEM_UI_FONT);
    }

    #[test]
    fn passes_over_generic_families() {
        let drawn = |family: &str| {
            assert_ne!(family, "sans-serif");
            false
        };
        assert_eq!(first_drawn(FAMILIES, drawn), SYSTEM_UI_FONT);
    }

    #[test]
    fn asks_for_medium_between_500_and_what_gpui_rates_it_on_apple_platforms() {
        let medium = gpui_weight(500.0).0;
        if cfg!(target_vendor = "apple") {
            assert!(medium > 500.0 && medium < 530.0);
        } else {
            assert_eq!(medium, 500.0);
        }
        for weight in [400.0, 600.0, 700.0] {
            assert_eq!(gpui_weight(weight).0, weight);
        }
    }
}
