//! Layer 6 of the library's customization (docs/library.md): the variant, size, tone, shape,
//! ratio or layout a component takes when the app gives it none. The web libraries' `Defaults`,
//! Compose's and React Native's do the same, for the same components and options.
//!
//! GPUI has no context that reaches a part of the window and the overlays opened from it, so
//! the defaults apply to the whole app, as the theme does.

use gpui_kit::{App, Global};

use crate::AgentApprovalTone;
use crate::AlertDialogTone;
use crate::AspectRatioValue;
use crate::AvatarSize;
use crate::BadgeTone;
use crate::BadgeToneStyle;
use crate::BannerTone;
use crate::BannerToneStyle;
use crate::BarListSize;
use crate::BarListTone;
use crate::ButtonVariant;
use crate::ButtonVariantStyle;
use crate::CardVariant;
use crate::CardVariantStyle;
use crate::ChartVariant;
use crate::ChipVariant;
use crate::ChipVariantStyle;
use crate::ControlSize;
use crate::CopyButtonSize;
use crate::CopyButtonVariant;
use crate::CustomBadgeTone;
use crate::CustomBannerTone;
use crate::CustomButtonVariant;
use crate::CustomCardVariant;
use crate::CustomChipVariant;
use crate::CustomTooltipVariant;
use crate::DateTimePickerSize;
use crate::DescriptionListLayout;
use crate::DiffViewLayout;
use crate::IconSize;
use crate::MediaCardLayout;
use crate::MeterTone;
use crate::NativeSelectSize;
use crate::ProgressRingSize;
use crate::SkeletonShape;
use crate::SourcesVariant;
use crate::SparklineTone;
use crate::SparklineVariant;
use crate::SpinnerSize;
use crate::SplitButtonVariant;
use crate::StackLayout;
use crate::StatusDotSize;
use crate::StatusDotTone;
use crate::StepsLayout;
use crate::TagInputSize;
use crate::TextTone;
use crate::TextVariant;
use crate::ThumbnailRatio;
use crate::ToastTone;
use crate::TooltipVariant;
use crate::TooltipVariantStyle;
use crate::TrackerSize;

/// The defaults of an [`AgentApproval`](crate::AgentApproval).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AgentApprovalDefaults {
    pub tone: Option<AgentApprovalTone>,
}

/// The defaults of an [`AlertDialog`](crate::AlertDialog).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AlertDialogDefaults {
    pub tone: Option<AlertDialogTone>,
}

/// The defaults of a [`CopyButton`](crate::CopyButton).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct CopyButtonDefaults {
    pub variant: Option<CopyButtonVariant>,
    pub size: Option<CopyButtonSize>,
}

/// The defaults of a [`DateTimePicker`](crate::DateTimePicker).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct DateTimePickerDefaults {
    pub size: Option<DateTimePickerSize>,
}

/// The defaults of a [`TagInput`](crate::TagInput).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct TagInputDefaults {
    pub size: Option<TagInputSize>,
}

/// The defaults of an [`Avatar`](crate::Avatar).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AvatarDefaults {
    pub size: Option<AvatarSize>,
}

/// The defaults of an [`AvatarStack`](crate::AvatarStack).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AvatarStackDefaults {
    pub size: Option<AvatarSize>,
}

/// The defaults of a [`Badge`](crate::Badge).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct BadgeDefaults {
    pub tone: Option<BadgeTone>,
    pub custom_tone: Option<&'static CustomBadgeTone>,
}

impl BadgeDefaults {
    /// Creates badge defaults with a project-defined [`CustomBadgeTone`].
    pub const fn custom(tone: &'static CustomBadgeTone) -> Self {
        Self {
            tone: None,
            custom_tone: Some(tone),
        }
    }

    pub const fn resolved_tone(self) -> Option<BadgeToneStyle> {
        if let Some(custom) = self.custom_tone {
            Some(BadgeToneStyle::Custom(custom))
        } else if let Some(built_in) = self.tone {
            Some(BadgeToneStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

/// The defaults of a [`Banner`](crate::Banner).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct BannerDefaults {
    pub tone: Option<BannerTone>,
    pub custom_tone: Option<&'static CustomBannerTone>,
}

impl BannerDefaults {
    /// Creates banner defaults with a project-defined [`CustomBannerTone`].
    pub const fn custom(tone: &'static CustomBannerTone) -> Self {
        Self {
            tone: None,
            custom_tone: Some(tone),
        }
    }

    pub const fn resolved_tone(self) -> Option<BannerToneStyle> {
        if let Some(custom) = self.custom_tone {
            Some(BannerToneStyle::Custom(custom))
        } else if let Some(built_in) = self.tone {
            Some(BannerToneStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

/// The defaults of a [`button`](crate::button).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ButtonDefaults {
    pub variant: Option<ButtonVariant>,
    pub custom_variant: Option<&'static CustomButtonVariant>,
    pub size: Option<ControlSize>,
}

impl ButtonDefaults {
    /// Creates button defaults with a project-defined [`CustomButtonVariant`].
    pub const fn custom(variant: &'static CustomButtonVariant) -> Self {
        Self {
            variant: None,
            custom_variant: Some(variant),
            size: None,
        }
    }

    pub const fn resolved_variant(self) -> Option<ButtonVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(ButtonVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(ButtonVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

/// The defaults of an [`icon`](crate::icon).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct IconDefaults {
    pub size: Option<IconSize>,
}

/// The defaults of an [`icon_button`](crate::icon_button).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct IconButtonDefaults {
    pub variant: Option<ButtonVariant>,
    pub custom_variant: Option<&'static CustomButtonVariant>,
    pub size: Option<ControlSize>,
}

impl IconButtonDefaults {
    /// Creates icon button defaults with a project-defined [`CustomButtonVariant`].
    pub const fn custom(variant: &'static CustomButtonVariant) -> Self {
        Self {
            variant: None,
            custom_variant: Some(variant),
            size: None,
        }
    }

    pub const fn resolved_variant(self) -> Option<ButtonVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(ButtonVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(ButtonVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

/// The defaults of a [`MediaCard`](crate::MediaCard).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct MediaCardDefaults {
    pub layout: Option<MediaCardLayout>,
}

/// The defaults of a [`ProgressRing`](crate::ProgressRing).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ProgressRingDefaults {
    pub size: Option<ProgressRingSize>,
}

/// The defaults of a [`Rating`](crate::Rating).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct RatingDefaults {
    pub size: Option<ControlSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct StepsDefaults {
    pub layout: Option<StepsLayout>,
}

/// The defaults of a [`Skeleton`](crate::Skeleton).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SkeletonDefaults {
    pub shape: Option<SkeletonShape>,
}

/// The defaults of a [`spinner`](crate::spinner).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SpinnerDefaults {
    pub size: Option<SpinnerSize>,
}

/// The defaults of a [`text`](crate::text).
#[derive(Debug, Clone, Copy, Default)]
pub struct TextDefaults {
    pub variant: Option<TextVariant>,
    pub custom_variant: Option<&'static crate::CustomTextVariant>,
    pub tone: Option<TextTone>,
}

impl PartialEq for TextDefaults {
    fn eq(&self, other: &Self) -> bool {
        self.variant == other.variant
            && self.tone == other.tone
            && self.custom_variant.map(|v| v.name) == other.custom_variant.map(|v| v.name)
    }
}

impl Eq for TextDefaults {}

impl TextDefaults {
    /// Creates text defaults with a project-defined [`CustomTextVariant`](crate::CustomTextVariant).
    pub const fn custom(variant: &'static crate::CustomTextVariant) -> Self {
        Self {
            variant: None,
            custom_variant: Some(variant),
            tone: None,
        }
    }

    pub const fn resolved_variant(self) -> Option<crate::TextVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(crate::TextVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(crate::TextVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

/// The defaults of a [`Card`](crate::Card).
#[derive(Debug, Clone, Copy, Default)]
pub struct CardDefaults {
    pub variant: Option<CardVariant>,
    pub custom_variant: Option<&'static CustomCardVariant>,
}

impl PartialEq for CardDefaults {
    fn eq(&self, other: &Self) -> bool {
        self.variant == other.variant
            && self.custom_variant.map(|v| v.name) == other.custom_variant.map(|v| v.name)
    }
}

impl Eq for CardDefaults {}

impl CardDefaults {
    /// Creates card defaults with a project-defined [`CustomCardVariant`].
    pub const fn custom(variant: &'static CustomCardVariant) -> Self {
        Self {
            variant: None,
            custom_variant: Some(variant),
        }
    }

    pub fn resolved_variant(self) -> Option<CardVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(CardVariantStyle::Custom(custom))
        } else {
            self.variant.map(CardVariantStyle::BuiltIn)
        }
    }
}

/// The defaults of a [`Chip`](crate::Chip).
#[derive(Debug, Clone, Copy, Default)]
pub struct ChipDefaults {
    pub variant: Option<ChipVariant>,
    pub custom_variant: Option<&'static CustomChipVariant>,
}

impl PartialEq for ChipDefaults {
    fn eq(&self, other: &Self) -> bool {
        self.variant == other.variant
            && self.custom_variant.map(|v| v.name) == other.custom_variant.map(|v| v.name)
    }
}

impl Eq for ChipDefaults {}

impl ChipDefaults {
    /// Creates chip defaults with a project-defined [`CustomChipVariant`].
    pub const fn custom(variant: &'static CustomChipVariant) -> Self {
        Self {
            variant: None,
            custom_variant: Some(variant),
        }
    }

    pub fn resolved_variant(self) -> Option<ChipVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(ChipVariantStyle::Custom(custom))
        } else {
            self.variant.map(ChipVariantStyle::BuiltIn)
        }
    }
}

/// The defaults of a [`Tooltip`](crate::Tooltip).
#[derive(Debug, Clone, Copy, Default)]
pub struct TooltipDefaults {
    pub variant: Option<TooltipVariant>,
    pub custom_variant: Option<&'static CustomTooltipVariant>,
}

impl PartialEq for TooltipDefaults {
    fn eq(&self, other: &Self) -> bool {
        self.variant == other.variant
            && self.custom_variant.map(|v| v.name) == other.custom_variant.map(|v| v.name)
    }
}

impl Eq for TooltipDefaults {}

impl TooltipDefaults {
    /// Creates tooltip defaults with a project-defined [`CustomTooltipVariant`].
    pub const fn custom(variant: &'static CustomTooltipVariant) -> Self {
        Self {
            variant: None,
            custom_variant: Some(variant),
        }
    }

    pub fn resolved_variant(self) -> Option<TooltipVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(TooltipVariantStyle::Custom(custom))
        } else {
            self.variant.map(TooltipVariantStyle::BuiltIn)
        }
    }
}

/// The defaults of a [`Thumbnail`](crate::Thumbnail).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ThumbnailDefaults {
    pub ratio: Option<ThumbnailRatio>,
}

/// The defaults of a [`Toast`](crate::Toast).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ToastDefaults {
    pub tone: Option<ToastTone>,
}

/// The defaults of a [`ToggleGroup`](crate::ToggleGroup).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ToggleGroupDefaults {
    pub size: Option<ControlSize>,
}

/// The defaults of a [`DescriptionList`](crate::DescriptionList).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct DescriptionListDefaults {
    pub layout: Option<DescriptionListLayout>,
}

/// The defaults of a [`Meter`](crate::Meter).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct MeterDefaults {
    pub tone: Option<MeterTone>,
}

/// The defaults of a [`Sparkline`](crate::Sparkline).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SparklineDefaults {
    pub variant: Option<SparklineVariant>,
    pub tone: Option<SparklineTone>,
}

/// The defaults of a [`SplitButton`](crate::SplitButton).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SplitButtonDefaults {
    pub variant: Option<SplitButtonVariant>,
    pub size: Option<ControlSize>,
}

/// The defaults of a [`StatusDot`](crate::StatusDot).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct StatusDotDefaults {
    pub size: Option<StatusDotSize>,
    pub tone: Option<StatusDotTone>,
}

/// The defaults of a [`BarList`](crate::BarList).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct BarListDefaults {
    pub tone: Option<BarListTone>,
    pub size: Option<BarListSize>,
}

/// The defaults of a [`Chart`](crate::Chart).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ChartDefaults {
    pub variant: Option<ChartVariant>,
}

/// The defaults of a [`DiffView`](crate::DiffView).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct DiffViewDefaults {
    pub layout: Option<DiffViewLayout>,
}

/// The defaults of a [`Sources`](crate::Sources).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SourcesDefaults {
    pub variant: Option<SourcesVariant>,
}

/// The defaults of a [`Tracker`](crate::Tracker).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct TrackerDefaults {
    pub size: Option<TrackerSize>,
}

/// The defaults of an [`AspectRatio`](crate::AspectRatio).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AspectRatioDefaults {
    pub ratio: Option<AspectRatioValue>,
}

/// The defaults of a [`NativeSelect`](crate::NativeSelect).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct NativeSelectDefaults {
    pub size: Option<NativeSelectSize>,
}

/// The defaults of a [`Stack`](crate::Stack).
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct StackDefaults {
    pub layout: Option<StackLayout>,
}

/// What the components take for an option they are given no value for. An option left `None`
/// keeps the component's own default. Register them with [`set_defaults`]:
///
/// ```ignore
/// set_defaults(
///     Defaults {
///         button: ButtonDefaults { size: Some(ControlSize::Lg), ..Default::default() },
///         ..Default::default()
///     },
///     cx,
/// );
/// ```
///
/// A value the app gives a component wins. The parts a component draws itself, such as a
/// banner's action, keep their own options.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Defaults {
    pub agent_approval: AgentApprovalDefaults,
    pub alert_dialog: AlertDialogDefaults,
    pub aspect_ratio: AspectRatioDefaults,
    pub avatar: AvatarDefaults,
    pub avatar_stack: AvatarStackDefaults,
    pub badge: BadgeDefaults,
    pub banner: BannerDefaults,
    pub bar_list: BarListDefaults,
    pub button: ButtonDefaults,
    pub card: CardDefaults,
    pub chart: ChartDefaults,
    pub chip: ChipDefaults,
    pub copy_button: CopyButtonDefaults,
    pub date_time_picker: DateTimePickerDefaults,
    pub description_list: DescriptionListDefaults,
    pub diff_view: DiffViewDefaults,
    pub icon: IconDefaults,
    pub icon_button: IconButtonDefaults,
    pub media_card: MediaCardDefaults,
    pub meter: MeterDefaults,
    pub native_select: NativeSelectDefaults,
    pub progress_ring: ProgressRingDefaults,
    pub rating: RatingDefaults,
    pub steps: StepsDefaults,
    pub skeleton: SkeletonDefaults,
    pub sources: SourcesDefaults,
    pub sparkline: SparklineDefaults,
    pub spinner: SpinnerDefaults,
    pub split_button: SplitButtonDefaults,
    pub stack: StackDefaults,
    pub status_dot: StatusDotDefaults,
    pub tag_input: TagInputDefaults,
    pub text: TextDefaults,
    pub thumbnail: ThumbnailDefaults,
    pub toast: ToastDefaults,
    pub toggle_group: ToggleGroupDefaults,
    pub tooltip: TooltipDefaults,
    pub tracker: TrackerDefaults,
}

impl Global for Defaults {}

/// Registers the defaults the components take from the next frame on, in place of the ones
/// registered before, and redraws the windows.
pub fn set_defaults(defaults: Defaults, cx: &mut App) {
    cx.set_global(defaults);
    cx.refresh_windows();
}

/// The defaults in effect: the registered ones, or none.
pub fn defaults(cx: &App) -> Defaults {
    cx.try_global::<Defaults>().copied().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::{
        AgentApprovalDefaults, AlertDialogDefaults, AspectRatioDefaults, AvatarDefaults,
        AvatarStackDefaults, BadgeDefaults, BannerDefaults, BarListDefaults, ButtonDefaults,
        CardDefaults, ChartDefaults, ChipDefaults, CopyButtonDefaults, DateTimePickerDefaults,
        Defaults, DescriptionListDefaults, DiffViewDefaults, IconButtonDefaults, IconDefaults,
        MediaCardDefaults, MeterDefaults, NativeSelectDefaults, ProgressRingDefaults,
        RatingDefaults, SkeletonDefaults, SourcesDefaults, SparklineDefaults, SpinnerDefaults,
        SplitButtonDefaults, StackDefaults, StatusDotDefaults, StepsDefaults, TagInputDefaults,
        TextDefaults, ThumbnailDefaults, ToastDefaults, ToggleGroupDefaults, TooltipDefaults,
        TrackerDefaults,
    };

    /// An option whose values the contract lists one by one, short of `surface`, which only the
    /// touch clients have: the web libraries' `Defaults` covers the same ones.
    const ENUMERATED: [&str; 6] = ["variant", "size", "tone", "shape", "ratio", "layout"];

    /// The options of each component in `Defaults`, by the contract's names. The pattern names
    /// every field, so a field added to `Defaults` does not compile until it is listed here.
    fn listed() -> BTreeMap<&'static str, Vec<&'static str>> {
        let Defaults {
            agent_approval: AgentApprovalDefaults { tone: _ },
            alert_dialog: AlertDialogDefaults { tone: _ },
            aspect_ratio: AspectRatioDefaults { ratio: _ },
            avatar: AvatarDefaults { size: _ },
            avatar_stack: AvatarStackDefaults { size: _ },
            badge:
                BadgeDefaults {
                    tone: _,
                    custom_tone: _,
                },
            banner:
                BannerDefaults {
                    tone: _,
                    custom_tone: _,
                },
            bar_list: BarListDefaults { tone: _, size: _ },
            button:
                ButtonDefaults {
                    variant: _,
                    custom_variant: _,
                    size: _,
                },
            card:
                CardDefaults {
                    variant: _,
                    custom_variant: _,
                },
            chart: ChartDefaults { variant: _ },
            chip:
                ChipDefaults {
                    variant: _,
                    custom_variant: _,
                },
            copy_button:
                CopyButtonDefaults {
                    variant: _,
                    size: _,
                },
            date_time_picker: DateTimePickerDefaults { size: _ },
            description_list: DescriptionListDefaults { layout: _ },
            diff_view: DiffViewDefaults { layout: _ },
            icon: IconDefaults { size: _ },
            icon_button:
                IconButtonDefaults {
                    variant: _,
                    custom_variant: _,
                    size: _,
                },
            media_card: MediaCardDefaults { layout: _ },
            meter: MeterDefaults { tone: _ },
            native_select: NativeSelectDefaults { size: _ },
            progress_ring: ProgressRingDefaults { size: _ },
            rating: RatingDefaults { size: _ },
            steps: StepsDefaults { layout: _ },
            skeleton: SkeletonDefaults { shape: _ },
            sources: SourcesDefaults { variant: _ },
            sparkline:
                SparklineDefaults {
                    variant: _,
                    tone: _,
                },
            spinner: SpinnerDefaults { size: _ },
            split_button:
                SplitButtonDefaults {
                    variant: _,
                    size: _,
                },
            stack: StackDefaults { layout: _ },
            status_dot: StatusDotDefaults { size: _, tone: _ },
            tag_input: TagInputDefaults { size: _ },
            text:
                TextDefaults {
                    variant: _,
                    custom_variant: _,
                    tone: _,
                },
            thumbnail: ThumbnailDefaults { ratio: _ },
            toast: ToastDefaults { tone: _ },
            toggle_group: ToggleGroupDefaults { size: _ },
            tooltip:
                TooltipDefaults {
                    variant: _,
                    custom_variant: _,
                },
            tracker: TrackerDefaults { size: _ },
        } = Defaults::default();
        BTreeMap::from([
            ("AgentApproval", vec!["tone"]),
            ("AlertDialog", vec!["tone"]),
            ("AspectRatio", vec!["ratio"]),
            ("Avatar", vec!["size"]),
            ("AvatarStack", vec!["size"]),
            ("Badge", vec!["tone"]),
            ("Banner", vec!["tone"]),
            ("BarList", vec!["size", "tone"]),
            ("Button", vec!["size", "variant"]),
            ("Card", vec!["variant"]),
            ("Chart", vec!["variant"]),
            ("Chip", vec!["variant"]),
            ("CopyButton", vec!["size", "variant"]),
            ("DateTimePicker", vec!["size"]),
            ("DescriptionList", vec!["layout"]),
            ("DiffView", vec!["layout"]),
            ("Icon", vec!["size"]),
            ("IconButton", vec!["size", "variant"]),
            ("MediaCard", vec!["layout"]),
            ("Meter", vec!["tone"]),
            ("NativeSelect", vec!["size"]),
            ("ProgressRing", vec!["size"]),
            ("Rating", vec!["size"]),
            ("Skeleton", vec!["shape"]),
            ("Sources", vec!["variant"]),
            ("Sparkline", vec!["tone", "variant"]),
            ("Spinner", vec!["size"]),
            ("SplitButton", vec!["size", "variant"]),
            ("Stack", vec!["layout"]),
            ("StatusDot", vec!["size", "tone"]),
            ("Steps", vec!["layout"]),
            ("TagInput", vec!["size"]),
            ("Text", vec!["tone", "variant"]),
            ("Thumbnail", vec!["ratio"]),
            ("Toast", vec!["tone"]),
            ("ToggleGroup", vec!["size"]),
            ("Tooltip", vec!["variant"]),
            ("Tracker", vec!["size"]),
        ])
    }

    #[test]
    fn every_enumerated_option_of_a_gpui_component_can_be_given_a_default() {
        // Tests run in the crate's directory, two below the one design/ is in.
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../design/components.json");
        let contract: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(path).expect("the contract is readable"))
                .expect("the contract is JSON");
        let mut expected = BTreeMap::new();
        for component in contract["components"]
            .as_array()
            .expect("a list of components")
        {
            if component["clients"].get("desktop-gpui").is_none() {
                continue;
            }
            let mut options: Vec<&str> = ENUMERATED
                .into_iter()
                .filter(|option| component["options"][option].is_array())
                .collect();
            options.sort_unstable();
            if !options.is_empty() {
                expected.insert(component["name"].as_str().expect("a name"), options);
            }
        }
        assert_eq!(listed(), expected);
    }
}
