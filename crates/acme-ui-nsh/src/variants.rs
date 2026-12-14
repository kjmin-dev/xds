//! Project-defined visual variant specs matching `xds export-variants --format gpui`
//! so generated Rust variant constants work identically on `acme-ui-nsh`.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use crate::components::buttons::ButtonVariant;
use crate::components::feedback::{BadgeTone, BannerTone};
use crate::components::typography::TextVariant;
use crate::theme::{adaptive, color, contrast, mode, resolve_color_token};

#[derive(Debug, Clone, Copy)]
pub enum ButtonColorRef {
    Transparent,
    None,
    Token(tokens::ColorToken),
    Custom {
        name: &'static str,
        light: tokens::Color,
        dark: tokens::Color,
        light_more: tokens::Color,
        dark_more: tokens::Color,
    },
}

const fn color_eq(a: tokens::Color, b: tokens::Color) -> bool {
    a.r == b.r && a.g == b.g && a.b == b.b && a.a.to_bits() == b.a.to_bits()
}

impl PartialEq for ButtonColorRef {
    fn eq(&self, other: &Self) -> bool {
        match (self, other) {
            (Self::Transparent, Self::Transparent) | (Self::None, Self::None) => true,
            (Self::Token(a), Self::Token(b)) => a == b,
            (
                Self::Custom {
                    name: a_name,
                    light: a_l,
                    dark: a_d,
                    light_more: a_lm,
                    dark_more: a_dm,
                },
                Self::Custom {
                    name: b_name,
                    light: b_l,
                    dark: b_d,
                    light_more: b_lm,
                    dark_more: b_dm,
                },
            ) => {
                a_name == b_name
                    && color_eq(*a_l, *b_l)
                    && color_eq(*a_d, *b_d)
                    && color_eq(*a_lm, *b_lm)
                    && color_eq(*a_dm, *b_dm)
            }
            _ => false,
        }
    }
}

impl Eq for ButtonColorRef {}

impl ButtonColorRef {
    #[must_use]
    pub fn resolve(self) -> AdaptiveColor {
        match self {
            Self::Transparent | Self::None => AdaptiveColor::TRANSPARENT,
            Self::Token(tok) => resolve_color_token(tok),
            Self::Custom {
                light,
                dark,
                light_more,
                dark_more,
                ..
            } => {
                let (l, d) = if contrast() == tokens::Contrast::More {
                    (light_more, dark_more)
                } else {
                    (light, dark)
                };
                match mode() {
                    tokens::Mode::Light | tokens::Mode::Dark => adaptive(l, d),
                }
            }
        }
    }

    #[must_use]
    pub fn resolve_hsla(self) -> Hsla {
        let adaptive_c = self.resolve();
        if mode() == tokens::Mode::Dark {
            adaptive_c.dark
        } else {
            adaptive_c.light
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ButtonBorderWidthRef {
    None,
    Thin,
    Thick,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ButtonShadowRef {
    None,
    Subtle,
    Raised,
    Overlay,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ButtonRadiusRef {
    Inherit,
    Sm,
    Md,
    Lg,
    Xl,
    Full,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ButtonStateSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
    pub shadow: ButtonShadowRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ButtonSelectedStateSpec {
    pub background: ButtonColorRef,
    pub background_hover: ButtonColorRef,
    pub background_pressed: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
    pub shadow: ButtonShadowRef,
    pub fill_icon: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ButtonDisabledStateSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ButtonAppearanceSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
    pub border_width: ButtonBorderWidthRef,
    pub shadow: ButtonShadowRef,
    pub radius: ButtonRadiusRef,
    pub hover: ButtonStateSpec,
    pub pressed: ButtonStateSpec,
    pub selected: Option<ButtonSelectedStateSpec>,
    pub disabled: ButtonDisabledStateSpec,
    pub reserve_border_when_selectable: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CustomButtonVariant {
    pub name: &'static str,
    pub base: ButtonVariant,
    pub description: Option<&'static str>,
    pub appearance: ButtonAppearanceSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ButtonVariantStyle {
    BuiltIn(ButtonVariant),
    Custom(&'static CustomButtonVariant),
}

impl From<ButtonVariant> for ButtonVariantStyle {
    fn from(v: ButtonVariant) -> Self {
        Self::BuiltIn(v)
    }
}

impl From<&'static CustomButtonVariant> for ButtonVariantStyle {
    fn from(v: &'static CustomButtonVariant) -> Self {
        Self::Custom(v)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct BadgeAppearanceSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub dot: ButtonColorRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CustomBadgeTone {
    pub name: &'static str,
    pub base: BadgeTone,
    pub description: Option<&'static str>,
    pub appearance: BadgeAppearanceSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BadgeToneStyle {
    BuiltIn(BadgeTone),
    Custom(&'static CustomBadgeTone),
}

impl From<BadgeTone> for BadgeToneStyle {
    fn from(t: BadgeTone) -> Self {
        Self::BuiltIn(t)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct BannerAppearanceSpec {
    pub background: ButtonColorRef,
    pub border: ButtonColorRef,
    pub accent: ButtonColorRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CustomBannerTone {
    pub name: &'static str,
    pub base: BannerTone,
    pub description: Option<&'static str>,
    pub appearance: BannerAppearanceSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BannerToneStyle {
    BuiltIn(BannerTone),
    Custom(&'static CustomBannerTone),
}

impl From<BannerTone> for BannerToneStyle {
    fn from(t: BannerTone) -> Self {
        Self::BuiltIn(t)
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum CardVariant {
    #[default]
    Standard,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CardStateSpec {
    pub background: ButtonColorRef,
    pub border_color: ButtonColorRef,
    pub shadow: ButtonShadowRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CardAppearanceSpec {
    pub background: ButtonColorRef,
    pub border_color: ButtonColorRef,
    pub border_width: ButtonBorderWidthRef,
    pub shadow: ButtonShadowRef,
    pub radius: ButtonRadiusRef,
    pub hover: CardStateSpec,
    pub pressed: CardStateSpec,
    pub selected: CardStateSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CustomCardVariant {
    pub name: &'static str,
    pub base: CardVariant,
    pub description: Option<&'static str>,
    pub appearance: CardAppearanceSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CardVariantStyle {
    BuiltIn(CardVariant),
    Custom(&'static CustomCardVariant),
}

impl From<CardVariant> for CardVariantStyle {
    fn from(v: CardVariant) -> Self {
        Self::BuiltIn(v)
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum ChipVariant {
    #[default]
    Standard,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ChipStateSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ChipSelectedStateSpec {
    pub background: ButtonColorRef,
    pub background_hover: ButtonColorRef,
    pub background_pressed: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ChipDisabledStateSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ChipAppearanceSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
    pub border_width: ButtonBorderWidthRef,
    pub radius: ButtonRadiusRef,
    pub hover: ChipStateSpec,
    pub pressed: ChipStateSpec,
    pub selected: ChipSelectedStateSpec,
    pub disabled: ChipDisabledStateSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CustomChipVariant {
    pub name: &'static str,
    pub base: ChipVariant,
    pub description: Option<&'static str>,
    pub appearance: ChipAppearanceSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChipVariantStyle {
    BuiltIn(ChipVariant),
    Custom(&'static CustomChipVariant),
}

impl From<ChipVariant> for ChipVariantStyle {
    fn from(v: ChipVariant) -> Self {
        Self::BuiltIn(v)
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum TextColorRef {
    Inherit,
    Token(tokens::ColorToken),
    Custom {
        name: &'static str,
        light: tokens::Color,
        dark: tokens::Color,
        light_more: tokens::Color,
        dark_more: tokens::Color,
    },
}

impl Eq for TextColorRef {}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TextFontSizeRef {
    Xs,
    Sm,
    Md,
    Lg,
    Xl,
    X2l,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TextFontWeightRef {
    Regular,
    Medium,
    Semibold,
    Bold,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TextLineHeightRef {
    Tight,
    Normal,
    Relaxed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TextFontFamilyRef {
    Sans,
    Mono,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TextAppearanceSpec {
    pub font_size: TextFontSizeRef,
    pub font_weight: TextFontWeightRef,
    pub line_height: TextLineHeightRef,
    pub font_family: TextFontFamilyRef,
    pub color: TextColorRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CustomTextVariant {
    pub name: &'static str,
    pub base: TextVariant,
    pub description: Option<&'static str>,
    pub appearance: TextAppearanceSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TextVariantStyle {
    BuiltIn(TextVariant),
    Custom(&'static CustomTextVariant),
}

impl From<TextVariant> for TextVariantStyle {
    fn from(v: TextVariant) -> Self {
        Self::BuiltIn(v)
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, PropEnum)]
pub enum TooltipVariant {
    #[default]
    Standard,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TooltipAppearanceSpec {
    pub background: ButtonColorRef,
    pub foreground: ButtonColorRef,
    pub border_color: ButtonColorRef,
    pub border_width: ButtonBorderWidthRef,
    pub shadow: ButtonShadowRef,
    pub radius: ButtonRadiusRef,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CustomTooltipVariant {
    pub name: &'static str,
    pub base: TooltipVariant,
    pub description: Option<&'static str>,
    pub appearance: TooltipAppearanceSpec,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TooltipVariantStyle {
    BuiltIn(TooltipVariant),
    Custom(&'static CustomTooltipVariant),
}

impl From<TooltipVariant> for TooltipVariantStyle {
    fn from(v: TooltipVariant) -> Self {
        Self::BuiltIn(v)
    }
}

pub(crate) fn resolve_text_color_ref(c: TextColorRef) -> Option<AdaptiveColor> {
    match c {
        TextColorRef::Inherit => None,
        TextColorRef::Token(tok) => Some(resolve_color_token(tok)),
        TextColorRef::Custom {
            light,
            dark,
            light_more,
            dark_more,
            ..
        } => {
            let (l, d) = if contrast() == tokens::Contrast::More {
                (light_more, dark_more)
            } else {
                (light, dark)
            };
            Some(AdaptiveColor {
                light: color(l),
                dark: color(d),
            })
        }
    }
}
