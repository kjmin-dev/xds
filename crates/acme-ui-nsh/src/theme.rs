//! Zero-overhead design-token theme bridge for Native Shell (NSH).
//!
//! Colors are resolved into an [`AdaptiveColor`], and a mode the app pins is handed to NSH as
//! the appearance it shows, so a switch between light and dark, the system's or the app's,
//! repaints natively whatever views read the colors: none is made again for it. An explicit
//! theme, contrast, density, motion, or input updates an engine-scoped signal of its own, and
//! the views that read it as they are made follow it under a `dynamic(...)` or in a binding
//! (`.bg(|| token_color(...))`).
//!
//! The same components run on the desktops, where a pointer presses them, and on iOS and
//! Android, where a finger does: [`input`] says which, and the sizes and the presentation of
//! what opens over the page follow it.

use acme_tokens as tokens;
use nsh_core::prelude::*;

/// The input device the components are drawn for: `design/components.json` calls a difference
/// between clients by it, and this client is both.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Input {
    /// A mouse or trackpad: compact controls, and menus and pickers that open beside their
    /// trigger.
    Pointer,
    /// A finger: controls at the touch sizes, and menus and pickers that open as a
    /// [`BottomSheet`](crate::BottomSheet).
    Touch,
}

/// Engine-scoped theme token set.
#[derive(Debug, Clone, Copy)]
struct ThemeTokensState {
    theme: &'static tokens::Theme,
    more: Option<&'static tokens::MoreContrast>,
}

impl PartialEq for ThemeTokensState {
    fn eq(&self, other: &Self) -> bool {
        std::ptr::eq(self.theme, other.theme)
            && match (self.more, other.more) {
                (Some(a), Some(b)) => std::ptr::eq(a, b),
                (None, None) => true,
                _ => false,
            }
    }
}

impl Default for ThemeTokensState {
    fn default() -> Self {
        Self {
            theme: &tokens::DEFAULT_THEME,
            more: Some(&tokens::DEFAULT_MORE_CONTRAST),
        }
    }
}

/// Explicit color mode override; `None` follows the OS appearance.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
struct ModeState(Option<tokens::Mode>);

/// Engine-scoped contrast configuration.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct ContrastState {
    contrast: tokens::Contrast,
    follow_system_contrast: bool,
}

impl Default for ContrastState {
    fn default() -> Self {
        Self {
            contrast: system_contrast(),
            follow_system_contrast: true,
        }
    }
}

/// Engine-scoped layout density.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct DensityState(tokens::Density);

impl Default for DensityState {
    fn default() -> Self {
        Self(tokens::Density::Comfortable)
    }
}

/// Engine-scoped motion preference.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct MotionState {
    motion: tokens::MotionPreference,
    follow_system_motion: bool,
}

impl Default for MotionState {
    fn default() -> Self {
        Self {
            motion: tokens::MotionPreference::Standard,
            follow_system_motion: true,
        }
    }
}

/// Explicit input override; `None` follows the platform the app runs on.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
struct InputState(Option<Input>);

fn get_global<T: Default + Clone + 'static>() -> T {
    try_global::<T>().map_or_else(T::default, |s| s.get())
}

fn set_global_if_changed<T: Default + Clone + PartialEq + 'static>(next: T) {
    if let Some(sig) = try_global::<T>()
        && sig.get_untracked() != next
    {
        sig.set(next);
    }
}

fn update_global_if_changed<T: Default + Clone + PartialEq + 'static>(f: impl FnOnce(&mut T)) {
    if let Some(sig) = try_global::<T>() {
        let mut next = sig.get_untracked();
        let prev = next.clone();
        f(&mut next);
        if next != prev {
            sig.set(next);
        }
    }
}

/// Converts a token [`tokens::Color`] into NSH's [`Hsla`] at zero allocation cost.
#[must_use]
pub const fn color(c: tokens::Color) -> Hsla {
    Rgba {
        r: c.r as f32 / 255.0,
        g: c.g as f32 / 255.0,
        b: c.b as f32 / 255.0,
        a: c.a,
    }
    .to_hsla()
}

/// Converts a `(light, dark)` token pair into a native [`AdaptiveColor`].
#[must_use]
pub const fn adaptive(light: tokens::Color, dark: tokens::Color) -> AdaptiveColor {
    AdaptiveColor {
        light: color(light),
        dark: color(dark),
    }
}

/// Converts a token [`tokens::Shadow`] into an NSH [`BoxShadow`].
#[must_use]
pub const fn box_shadow(s: tokens::Shadow) -> BoxShadow {
    BoxShadow {
        offset_x: px(s.offset_x),
        offset_y: px(s.offset_y),
        blur: px(s.blur),
        spread: px(s.spread),
        color: Rgba {
            r: s.color.r as f32 / 255.0,
            g: s.color.g as f32 / 255.0,
            b: s.color.b as f32 / 255.0,
            a: s.color.a,
        }
        .to_packed(),
        inset: false,
    }
}

/// Initializes the default Acme theme state on the current NSH engine.
pub fn init() {
    set_global_if_changed(ThemeTokensState::default());
    set_global_if_changed(ModeState::default());
    set_global_if_changed(ContrastState::default());
    set_global_if_changed(DensityState::default());
    set_global_if_changed(MotionState::default());
    set_global_if_changed(InputState::default());
    crate::direction::init();
}

/// Registers a custom [`tokens::Theme`] (e.g., from `xds export-theme`).
pub fn set_theme(theme: &'static tokens::Theme) {
    update_global_if_changed::<ThemeTokensState>(|s| s.theme = theme);
}

/// Registers or clears the high-contrast palette for the active theme.
pub fn set_more_contrast(more: Option<&'static tokens::MoreContrast>) {
    update_global_if_changed::<ThemeTokensState>(|s| s.more = more);
}

/// The active [`tokens::Theme`].
#[must_use]
pub fn theme() -> &'static tokens::Theme {
    get_global::<ThemeTokensState>().theme
}

/// The active color mode (explicit override or live OS appearance).
#[must_use]
pub fn mode() -> tokens::Mode {
    if let Some(explicit) = get_global::<ModeState>().0 {
        return explicit;
    }
    if try_global::<ModeState>().is_some() && dark() {
        tokens::Mode::Dark
    } else {
        tokens::Mode::Light
    }
}

/// Pins the color mode to light or dark, stopping OS appearance tracking. What the platform
/// draws itself (the status bar, an alert, a glass surface) follows too.
pub fn set_mode(mode: tokens::Mode) {
    pin_mode(Some(mode));
}

/// Returns color mode to following the OS appearance.
pub fn follow_system_mode() {
    pin_mode(None);
}

/// Keeps the mode for [`mode`], and has NSH show the app in it: the light or the dark half of
/// every [`AdaptiveColor`] that is mounted, so that a view that read [`token_color`] once, as
/// it was made, changes with the mode as well.
fn pin_mode(mode: Option<tokens::Mode>) {
    if let Some(state) = try_global::<ModeState>()
        && state.get_untracked().0 != mode
    {
        state.set(ModeState(mode));
        set_color_scheme(match mode {
            Some(tokens::Mode::Light) => Appearance::Light,
            Some(tokens::Mode::Dark) => Appearance::Dark,
            None => Appearance::System,
        });
    }
}

/// The active contrast setting.
#[must_use]
pub fn contrast() -> tokens::Contrast {
    get_global::<ContrastState>().contrast
}

/// Pins the contrast level to standard or more contrast.
pub fn set_contrast(contrast: tokens::Contrast) {
    set_global_if_changed(ContrastState {
        contrast,
        follow_system_contrast: false,
    });
}

/// The active layout density.
#[must_use]
pub fn density() -> tokens::Density {
    get_global::<DensityState>().0
}

/// Switches layout density across all subscribing components.
pub fn set_density(density: tokens::Density) {
    set_global_if_changed(DensityState(density));
}

/// The active motion preference (explicit override or live OS Reduce Motion setting).
#[must_use]
pub fn motion() -> tokens::MotionPreference {
    let s = get_global::<MotionState>();
    if !s.follow_system_motion {
        return s.motion;
    }
    if try_global::<MotionState>().is_some() && reduce_motion() {
        tokens::MotionPreference::Reduced
    } else {
        tokens::MotionPreference::Standard
    }
}

/// Pins the motion preference to standard or reduced.
pub fn set_motion(motion: tokens::MotionPreference) {
    set_global_if_changed(MotionState {
        motion,
        follow_system_motion: false,
    });
}

/// Whether reduced motion is currently active.
#[must_use]
pub fn reduced_motion() -> bool {
    motion() == tokens::MotionPreference::Reduced
}

/// The motion tokens for the active theme and motion preference.
#[must_use]
pub fn motion_tokens() -> &'static tokens::MotionTokens {
    let pref = motion();
    theme().motion_for(pref)
}

/// The input the platform has: a finger on iOS and Android, and on a phone's or tablet's
/// browser; a pointer on the desktops, as NSH's own components tell them apart (`is_desktop`).
/// Outside an engine (a unit test of a component's model) it is a pointer.
fn system_input() -> Input {
    if try_os().is_some() && !is_desktop() {
        Input::Touch
    } else {
        Input::Pointer
    }
}

/// The input the components are drawn for: the one [`set_input`] pinned, else the platform's.
#[must_use]
pub fn input() -> Input {
    get_global::<InputState>().0.unwrap_or_else(system_input)
}

/// Pins the input, whatever the platform: a touch-screen kiosk on a desktop OS, or a design
/// preview that shows both forms on one machine.
pub fn set_input(input: Input) {
    set_global_if_changed(InputState(Some(input)));
}

/// Returns the input to the platform's.
pub fn follow_system_input() {
    set_global_if_changed(InputState(None));
}

/// The control sizes for the active theme, input and density.
#[must_use]
pub fn sizes() -> &'static tokens::Sizes {
    let t = theme();
    let d = density();
    match (input(), d) {
        (Input::Pointer, density) => t.sizes(density),
        (Input::Touch, tokens::Density::Comfortable) => &t.touch,
        (Input::Touch, tokens::Density::Compact) => &t.touch_compact,
    }
}

const fn colors_for(
    tokens_state: ThemeTokensState,
    contrast_level: tokens::Contrast,
    mode: tokens::Mode,
) -> &'static tokens::Colors {
    match (contrast_level, tokens_state.more) {
        (tokens::Contrast::More, Some(more)) => more.colors(mode),
        _ => tokens_state.theme.colors(mode),
    }
}

/// The active color table for the current mode and contrast (useful for single-color APIs like
/// `Canvas` or `Input::placeholder_color`).
#[must_use]
pub fn palette() -> &'static tokens::Colors {
    let tokens_state = get_global::<ThemeTokensState>();
    let contrast_level = contrast();
    let active_mode = mode();
    colors_for(tokens_state, contrast_level, active_mode)
}

/// Resolves a semantic color token into an [`AdaptiveColor`], for the theme and the contrast.
///
/// It holds the light and the dark value whichever the mode is, so a change of the mode, the
/// system's or one the app pins, repaints natively without re-evaluating Rust closures.
#[must_use]
pub fn token_color(pick: fn(&tokens::Colors) -> tokens::Color) -> AdaptiveColor {
    adaptive_colors(pick)
}

/// Resolves a [`tokens::ColorToken`] enum into an [`AdaptiveColor`].
#[must_use]
pub fn resolve_color_token(tok: tokens::ColorToken) -> AdaptiveColor {
    adaptive_colors(|colors| colors.color(tok))
}

fn adaptive_colors(pick: impl Fn(&tokens::Colors) -> tokens::Color) -> AdaptiveColor {
    let tokens_state = get_global::<ThemeTokensState>();
    let contrast_level = contrast();
    let of = |mode| pick(colors_for(tokens_state, contrast_level, mode));
    adaptive(of(tokens::Mode::Light), of(tokens::Mode::Dark))
}

/// Returns a single [`Hsla`] for the active mode without subscribing when untracked.
#[must_use]
pub fn active_hsla(pick: fn(&tokens::Colors) -> tokens::Color) -> Hsla {
    color(pick(palette()))
}

/// Converts a token font weight (`f32`) to NSH's [`FontWeight`].
#[must_use]
pub const fn font_weight(weight: f32) -> FontWeight {
    FontWeight(weight as u16)
}

/// Applies a typographic role (`size`, `weight`, `line_height`, and `letter_spacing`) directly
/// to any [`Styled`] element with zero string parsing.
pub trait TypographyExt: Styled + Sized {
    fn typography(self, style: tokens::Typography) -> Self {
        let styled = self
            .text_size(px(style.size))
            .font_weight(font_weight(style.weight))
            .line_height(px(style.line_height_px()));
        if style.letter_spacing == 0.0 {
            styled
        } else {
            styled.letter_spacing(px(style.letter_spacing))
        }
    }
}

impl<T: Styled> TypographyExt for T {}

/// Whether macOS Increase Contrast is enabled.
#[cfg(all(target_os = "macos", not(test)))]
fn system_contrast() -> tokens::Contrast {
    if objc2_app_kit::NSWorkspace::sharedWorkspace().accessibilityDisplayShouldIncreaseContrast() {
        tokens::Contrast::More
    } else {
        tokens::Contrast::Standard
    }
}

/// Whether iOS Increase Contrast is enabled, which UIKit calls darker system colors.
#[cfg(all(target_os = "ios", not(test)))]
fn system_contrast() -> tokens::Contrast {
    if objc2_ui_kit::UIAccessibilityDarkerSystemColorsEnabled() {
        tokens::Contrast::More
    } else {
        tokens::Contrast::Standard
    }
}

// Windows, Linux and Android report no contrast setting NSH or a safe binding reads, so an
// app asks for more contrast there with `set_contrast`.
#[cfg(not(all(any(target_os = "macos", target_os = "ios"), not(test))))]
const fn system_contrast() -> tokens::Contrast {
    tokens::Contrast::Standard
}

/// Parses a CSS hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`) or `rgb(...)`/`rgba(...)` color
/// string into an NSH [`Hsla`]. Used by TSX props that accept token color strings.
#[must_use]
pub(crate) fn parse_css_color(input: &str) -> Option<Hsla> {
    let trimmed = input.trim();
    if let Some(hex) = trimmed.strip_prefix('#') {
        let (r, g, b, a) = match hex.len() {
            3 => {
                let r = u8::from_str_radix(&hex[0..1], 16).ok()? * 17;
                let g = u8::from_str_radix(&hex[1..2], 16).ok()? * 17;
                let b = u8::from_str_radix(&hex[2..3], 16).ok()? * 17;
                (r, g, b, 1.0)
            }
            4 => {
                let r = u8::from_str_radix(&hex[0..1], 16).ok()? * 17;
                let g = u8::from_str_radix(&hex[1..2], 16).ok()? * 17;
                let b = u8::from_str_radix(&hex[2..3], 16).ok()? * 17;
                let a = f32::from(u8::from_str_radix(&hex[3..4], 16).ok()? * 17) / 255.0;
                (r, g, b, a)
            }
            6 => {
                let r = u8::from_str_radix(&hex[0..2], 16).ok()?;
                let g = u8::from_str_radix(&hex[2..4], 16).ok()?;
                let b = u8::from_str_radix(&hex[4..6], 16).ok()?;
                (r, g, b, 1.0)
            }
            8 => {
                let r = u8::from_str_radix(&hex[0..2], 16).ok()?;
                let g = u8::from_str_radix(&hex[2..4], 16).ok()?;
                let b = u8::from_str_radix(&hex[4..6], 16).ok()?;
                let a = f32::from(u8::from_str_radix(&hex[6..8], 16).ok()?) / 255.0;
                (r, g, b, a)
            }
            _ => return None,
        };
        return Some(color(tokens::Color::rgba(r, g, b, a)));
    }
    if let Some(inner) = trimmed
        .strip_prefix("rgba(")
        .or_else(|| trimmed.strip_prefix("rgb("))
        .and_then(|s| s.strip_suffix(')'))
    {
        let mut parts = inner.split(',').map(str::trim);
        let r: u8 = parts.next()?.parse().ok()?;
        let g: u8 = parts.next()?.parse().ok()?;
        let b: u8 = parts.next()?.parse().ok()?;
        let a: f32 = match parts.next() {
            Some(raw) => raw.parse::<f32>().ok()?.clamp(0.0, 1.0),
            None => 1.0,
        };
        if parts.next().is_some() {
            return None;
        }
        return Some(color(tokens::Color::rgba(r, g, b, a)));
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn color_conversion_preserves_alpha() {
        let hsla = color(tokens::Color::rgba(255, 0, 0, 0.5));
        assert!((hsla.a - 0.5).abs() < 0.01);
    }

    #[test]
    fn adaptive_packs_light_and_dark() {
        let a = adaptive(
            tokens::DEFAULT_THEME.light.background_base,
            tokens::DEFAULT_THEME.dark.background_base,
        );
        assert_ne!(a.light, a.dark);
    }

    #[test]
    fn parses_css_color_formats() {
        assert_eq!(
            parse_css_color("#4f46e5"),
            Some(color(tokens::Color::rgba(0x4f, 0x46, 0xe5, 1.0)))
        );
        assert_eq!(
            parse_css_color("#f0a"),
            Some(color(tokens::Color::rgba(0xff, 0x00, 0xaa, 1.0)))
        );
        let alpha_hex = parse_css_color("#4f46e580").expect("8-digit hex");
        assert!((alpha_hex.a - (128.0 / 255.0)).abs() < 0.01);
        let short_alpha = parse_css_color("#f0a8").expect("4-digit hex");
        assert!((short_alpha.a - (0x88 as f32 / 255.0)).abs() < 0.01);
        assert_eq!(
            parse_css_color("rgb(79, 70, 229)"),
            Some(color(tokens::Color::rgba(79, 70, 229, 1.0)))
        );
        let rgba = parse_css_color("rgba(79, 70, 229, 0.5)").expect("rgba");
        assert!((rgba.a - 0.5).abs() < 0.01);
        assert_eq!(parse_css_color("not-a-color"), None);
        assert_eq!(parse_css_color("#12345"), None);
    }
}
