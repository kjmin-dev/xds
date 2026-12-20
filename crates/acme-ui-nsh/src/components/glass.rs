//! The surface of what floats over the page where a finger presses it: [`Surface`], which
//! [`TopBar`](crate::TopBar), [`TabBar`](crate::TabBar),
//! [`NavigationRail`](crate::NavigationRail) and [`BottomSheet`](crate::BottomSheet) take.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use crate::theme::{contrast, theme, token_color};

/// What a bar or a sheet is drawn on.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum Surface {
    /// The component's own opaque background.
    #[default]
    Solid,
    /// The page behind it with NSH's native `glassEffect` (Apple Liquid Glass on iOS 26+ and
    /// macOS 26+, and NSH's runtime-shader glass on Android 13+) and `backdropFilter` blur and
    /// saturation fallback elsewhere. At more contrast it is the opaque `color.glass.fallback`,
    /// which keeps what is on it readable.
    Glass,
}

impl Surface {
    /// Whether the page shows through: glass, unless more contrast was asked for.
    pub(crate) fn is_translucent(self) -> bool {
        self == Self::Glass && contrast() == tokens::Contrast::Standard
    }

    /// The color of what is written on it: `on_solid` on the component's own background.
    pub(crate) fn foreground(self, on_solid: AdaptiveColor) -> AdaptiveColor {
        match self {
            Self::Solid => on_solid,
            Self::Glass => token_color(|c| c.glass_foreground),
        }
    }
}

/// Draws a [`Surface`] behind an element.
pub(crate) trait SurfaceExt: Styled + Sized {
    /// `solid` on a solid surface. On glass at standard contrast, NSH's native `glassEffect`
    /// with the tint over the blurred page (`strong` for a sheet, whose page lies under a
    /// scrim) inside the glass border; at more contrast, the opaque `color.glass.fallback`.
    fn surface(self, surface: Surface, solid: AdaptiveColor, strong: bool) -> Self {
        let t = theme();
        match surface {
            Surface::Solid => self.bg(solid),
            Surface::Glass if surface.is_translucent() => self
                .glass_effect(nsh_core::GlassEffect::Regular)
                .bg(if strong {
                    token_color(|c| c.glass_tint_strong)
                } else {
                    token_color(|c| c.glass_tint)
                })
                .backdrop_blur(px(t.glass.blur))
                .backdrop_saturate(t.glass.saturation)
                .border(px(t.border.width_thin))
                .border_color(token_color(|c| c.glass_border)),
            Surface::Glass => self
                .bg(token_color(|c| c.glass_fallback))
                .border(px(t.border.width_thin))
                .border_color(token_color(|c| c.glass_border)),
        }
    }
}

impl<T: Styled> SurfaceExt for T {}
