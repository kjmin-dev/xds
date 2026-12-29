//! Acme design tokens as a Rust value.
//!
//! The values live in `design/tokens/*.json`. `mise run //:tokens` regenerates
//! [`generated`](self) from them, and CI fails if the committed file is out of date. A [`Theme`]
//! holds every token, and [`DEFAULT_THEME`] is the one the token files describe; a UI layer
//! reads the theme it is given rather than one of them in particular. This crate has no
//! dependencies, so any UI layer can convert the plain types below into its own.

#![forbid(unsafe_code)]

// Generated code is laid out by its generator, not by rustfmt.
#[rustfmt::skip]
mod generated;
mod code;
mod markdown;

pub use code::{CodeTokenKind, code_tokens};
pub use generated::*;
pub use markdown::{MarkdownAlign, MarkdownBlock, MarkdownRun, markdown_blocks, markdown_text};

/// An sRGB color with straight (non-premultiplied) alpha.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Color {
    pub r: u8,
    pub g: u8,
    pub b: u8,
    /// 0.0 is fully transparent, 1.0 fully opaque.
    pub a: f32,
}

impl Color {
    pub const fn rgba(r: u8, g: u8, b: u8, a: f32) -> Self {
        Self { r, g, b, a }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Mode {
    Light,
    Dark,
}

/// The contrast the colors are drawn at: standard, or the more a person asks the system for.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub enum Contrast {
    #[default]
    Standard,
    More,
}

/// Layout density scale: comfortable (default) or tightened compact chrome.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub enum Density {
    #[default]
    Comfortable,
    Compact,
}

/// Motion preference: standard animated transitions or reduced/instant transitions.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub enum MotionPreference {
    #[default]
    Standard,
    Reduced,
}

impl MoreContrast {
    /// The color tokens at more contrast for one [`Mode`].
    pub const fn colors(&self, mode: Mode) -> &Colors {
        match mode {
            Mode::Light => &self.light,
            Mode::Dark => &self.dark,
        }
    }
}

impl Theme {
    /// The color tokens for one [`Mode`].
    pub const fn colors(&self, mode: Mode) -> &Colors {
        match mode {
            Mode::Light => &self.light,
            Mode::Dark => &self.dark,
        }
    }

    /// The pointer control sizes for one [`Density`].
    pub const fn sizes(&self, density: Density) -> &Sizes {
        match density {
            Density::Comfortable => &self.pointer,
            Density::Compact => &self.pointer_compact,
        }
    }

    /// The motion tokens for one [`MotionPreference`].
    pub const fn motion_for(&self, preference: MotionPreference) -> &MotionTokens {
        match preference {
            MotionPreference::Standard => &self.motion,
            MotionPreference::Reduced => &self.motion_reduced,
        }
    }
}

/// A cubic Bézier easing curve: `[x1, y1, x2, y2]`.
pub type CubicBezier = [f32; 4];

/// One layer of a drop shadow. Lengths are in logical pixels.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Shadow {
    pub color: Color,
    pub offset_x: f32,
    pub offset_y: f32,
    pub blur: f32,
    pub spread: f32,
}

/// A text style. Sizes are in logical pixels.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Typography {
    pub size: f32,
    pub weight: f32,
    /// A multiple of `size`.
    pub line_height: f32,
    pub letter_spacing: f32,
}

impl Typography {
    /// The line height in logical pixels.
    pub fn line_height_px(&self) -> f32 {
        (self.size * self.line_height).round()
    }
}

// Checked when the crate compiles, so a token edit that breaks these cannot build.
const _: () = {
    assert!(DEFAULT_THEME.touch.control_md > DEFAULT_THEME.pointer.control_md);
    // WCAG 2.2 (2.5.8) for a pointer; the platform guidelines for a finger.
    assert!(DEFAULT_THEME.pointer.target_min >= 24.0);
    assert!(DEFAULT_THEME.touch.target_min >= 44.0);
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn line_height_is_whole_pixels() {
        let typography = DEFAULT_THEME.typography;
        assert_eq!(typography.body.line_height_px(), 24.0);
        assert_eq!(typography.display.line_height_px(), 35.0);
    }

    #[test]
    fn both_modes_are_generated() {
        assert_ne!(
            DEFAULT_THEME.colors(Mode::Light).background_base,
            DEFAULT_THEME.colors(Mode::Dark).background_base
        );
    }
}
