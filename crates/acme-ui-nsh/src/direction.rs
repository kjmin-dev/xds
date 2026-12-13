//! Writing direction (`Ltr` / `Rtl`) and logical styling helpers for NSH.

use acme_tokens::{LabelLocale, LocaleDirection};
use nsh_core::prelude::*;

/// The writing direction the components lay out in.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash)]
pub enum Direction {
    #[default]
    Ltr,
    Rtl,
}

impl Direction {
    #[must_use]
    pub const fn is_rtl(self) -> bool {
        matches!(self, Self::Rtl)
    }

    #[must_use]
    pub const fn layout_direction(self) -> LayoutDirection {
        match self {
            Self::Ltr => LayoutDirection::Ltr,
            Self::Rtl => LayoutDirection::Rtl,
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
struct DirectionState {
    explicit: Option<Direction>,
}

pub(crate) fn init() {
    if let Some(sig) = try_global::<DirectionState>() {
        let detected = sys_locale::get_locale().map_or(Direction::Ltr, |tag| {
            match LabelLocale::from_tag(&tag).direction() {
                LocaleDirection::Ltr => Direction::Ltr,
                LocaleDirection::Rtl => Direction::Rtl,
            }
        });
        sig.set(DirectionState {
            explicit: Some(detected),
        });
    }
}

/// The active writing direction.
#[must_use]
pub fn direction() -> Direction {
    try_global::<DirectionState>()
        .and_then(|sig| sig.get().explicit)
        .unwrap_or(Direction::Ltr)
}

/// Sets the writing direction for all subscribing components.
pub fn set_direction(dir: Direction) {
    if let Some(sig) = try_global::<DirectionState>() {
        sig.set(DirectionState {
            explicit: Some(dir),
        });
    }
}

/// Logical padding/margin helpers that respect [`Direction`].
pub trait DirectionalExt: Styled + Sized {
    fn ps_in(self, dir: Direction, value: Points) -> Self {
        if dir.is_rtl() {
            self.pr(value)
        } else {
            self.pl(value)
        }
    }

    fn pe_in(self, dir: Direction, value: Points) -> Self {
        if dir.is_rtl() {
            self.pl(value)
        } else {
            self.pr(value)
        }
    }

    fn ms_in(self, dir: Direction, value: Points) -> Self {
        if dir.is_rtl() {
            self.mr(value)
        } else {
            self.ml(value)
        }
    }

    fn me_in(self, dir: Direction, value: Points) -> Self {
        if dir.is_rtl() {
            self.ml(value)
        } else {
            self.mr(value)
        }
    }
}

impl<T: Styled> DirectionalExt for T {}
