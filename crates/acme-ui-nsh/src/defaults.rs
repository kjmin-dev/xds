//! Component option defaults (`Defaults`), held to `design/components.json`.

use nsh_core::element::try_global;

use crate::components::buttons::{
    ButtonVariant, ControlSize, CopyButtonSize, CopyButtonVariant, SplitButtonVariant,
};
use crate::components::data_nav::{DescriptionListLayout, StepsLayout};
use crate::components::feedback::{
    BadgeTone, BannerTone, MeterTone, ProgressRingSize, SparklineTone, SparklineVariant,
    SpinnerSize, StatusDotSize, StatusDotTone, ToastTone,
};
use crate::components::inputs::TagInputSize;
use crate::components::media::{
    AvatarSize, IconSize, MediaCardLayout, SkeletonShape, ThumbnailRatio,
};
use crate::components::overlays::AlertDialogTone;
use crate::components::pickers::DateTimePickerSize;
use crate::components::tier2::{BarListSize, BarListTone, ChartVariant, TrackerSize};
use crate::components::tier3::{AgentApprovalTone, DiffViewLayout, SourcesVariant};
use crate::components::tier4::{AspectRatioPreset, FabSize, FabTone, StackLayout};
use crate::components::typography::{TextTone, TextVariant};
use crate::variants::{
    BadgeToneStyle, BannerToneStyle, ButtonVariantStyle, CardVariant, CardVariantStyle,
    ChipVariant, ChipVariantStyle, CustomBadgeTone, CustomBannerTone, CustomButtonVariant,
    CustomCardVariant, CustomChipVariant, CustomTextVariant, CustomTooltipVariant,
    TextVariantStyle, TooltipVariant, TooltipVariantStyle,
};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AlertDialogDefaults {
    pub tone: Option<AlertDialogTone>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AvatarDefaults {
    pub size: Option<AvatarSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AvatarStackDefaults {
    pub size: Option<AvatarSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct BadgeDefaults {
    pub tone: Option<BadgeTone>,
    pub custom_tone: Option<&'static CustomBadgeTone>,
}

impl BadgeDefaults {
    pub const fn custom(tone: &'static CustomBadgeTone) -> Self {
        Self {
            tone: None,
            custom_tone: Some(tone),
        }
    }

    pub(crate) const fn resolved_tone(self) -> Option<BadgeToneStyle> {
        if let Some(custom) = self.custom_tone {
            Some(BadgeToneStyle::Custom(custom))
        } else if let Some(built_in) = self.tone {
            Some(BadgeToneStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct BannerDefaults {
    pub tone: Option<BannerTone>,
    pub custom_tone: Option<&'static CustomBannerTone>,
}

impl BannerDefaults {
    pub const fn custom(tone: &'static CustomBannerTone) -> Self {
        Self {
            tone: None,
            custom_tone: Some(tone),
        }
    }

    pub(crate) const fn resolved_tone(self) -> Option<BannerToneStyle> {
        if let Some(custom) = self.custom_tone {
            Some(BannerToneStyle::Custom(custom))
        } else if let Some(built_in) = self.tone {
            Some(BannerToneStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ButtonDefaults {
    pub variant: Option<ButtonVariant>,
    pub custom_variant: Option<&'static CustomButtonVariant>,
    pub size: Option<ControlSize>,
}

impl ButtonDefaults {
    pub const fn custom(variant: &'static CustomButtonVariant) -> Self {
        Self {
            variant: None,
            custom_variant: Some(variant),
            size: None,
        }
    }

    pub(crate) const fn resolved_variant(self) -> Option<ButtonVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(ButtonVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(ButtonVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct CardDefaults {
    pub variant: Option<CardVariant>,
    pub custom_variant: Option<&'static CustomCardVariant>,
}

impl CardDefaults {
    pub(crate) const fn resolved_variant(self) -> Option<CardVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(CardVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(CardVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ChipDefaults {
    pub variant: Option<ChipVariant>,
    pub custom_variant: Option<&'static CustomChipVariant>,
}

impl ChipDefaults {
    pub(crate) const fn resolved_variant(self) -> Option<ChipVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(ChipVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(ChipVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct CopyButtonDefaults {
    pub variant: Option<CopyButtonVariant>,
    pub size: Option<CopyButtonSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct DateTimePickerDefaults {
    pub size: Option<DateTimePickerSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct IconDefaults {
    pub size: Option<IconSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct IconButtonDefaults {
    pub variant: Option<ButtonVariant>,
    pub custom_variant: Option<&'static CustomButtonVariant>,
    pub size: Option<ControlSize>,
}

impl IconButtonDefaults {
    pub(crate) const fn resolved_variant(self) -> Option<ButtonVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(ButtonVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(ButtonVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct MediaCardDefaults {
    pub layout: Option<MediaCardLayout>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ProgressRingDefaults {
    pub size: Option<ProgressRingSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct RatingDefaults {
    pub size: Option<ControlSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SkeletonDefaults {
    pub shape: Option<SkeletonShape>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SpinnerDefaults {
    pub size: Option<SpinnerSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct StepsDefaults {
    pub layout: Option<StepsLayout>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct TagInputDefaults {
    pub size: Option<TagInputSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct TextDefaults {
    pub variant: Option<TextVariant>,
    pub custom_variant: Option<&'static CustomTextVariant>,
    pub tone: Option<TextTone>,
}

impl TextDefaults {
    pub(crate) const fn resolved_variant(self) -> Option<TextVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(TextVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(TextVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ThumbnailDefaults {
    pub ratio: Option<ThumbnailRatio>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ToastDefaults {
    pub tone: Option<ToastTone>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ToggleGroupDefaults {
    pub size: Option<ControlSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct TooltipDefaults {
    pub variant: Option<TooltipVariant>,
    pub custom_variant: Option<&'static CustomTooltipVariant>,
}

impl TooltipDefaults {
    pub(crate) const fn resolved_variant(self) -> Option<TooltipVariantStyle> {
        if let Some(custom) = self.custom_variant {
            Some(TooltipVariantStyle::Custom(custom))
        } else if let Some(built_in) = self.variant {
            Some(TooltipVariantStyle::BuiltIn(built_in))
        } else {
            None
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct DescriptionListDefaults {
    pub layout: Option<DescriptionListLayout>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct MeterDefaults {
    pub tone: Option<MeterTone>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SparklineDefaults {
    pub variant: Option<SparklineVariant>,
    pub tone: Option<SparklineTone>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SplitButtonDefaults {
    pub variant: Option<SplitButtonVariant>,
    pub size: Option<ControlSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct StatusDotDefaults {
    pub size: Option<StatusDotSize>,
    pub tone: Option<StatusDotTone>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct BarListDefaults {
    pub tone: Option<BarListTone>,
    pub size: Option<BarListSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ChartDefaults {
    pub variant: Option<ChartVariant>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct TrackerDefaults {
    pub size: Option<TrackerSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AgentApprovalDefaults {
    pub tone: Option<AgentApprovalTone>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct DiffViewDefaults {
    pub layout: Option<DiffViewLayout>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct SourcesDefaults {
    pub variant: Option<SourcesVariant>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct AspectRatioDefaults {
    pub ratio: Option<AspectRatioPreset>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct FabDefaults {
    pub size: Option<FabSize>,
    pub tone: Option<FabTone>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct NativeSelectDefaults {
    pub size: Option<ControlSize>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct StackDefaults {
    pub layout: Option<StackLayout>,
}

/// Option defaults for every component that accepts an enumerated variant, size, tone, shape,
/// ratio, or layout.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Defaults {
    // keep-sorted start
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
    pub fab: FabDefaults,
    pub icon: IconDefaults,
    pub icon_button: IconButtonDefaults,
    pub media_card: MediaCardDefaults,
    pub meter: MeterDefaults,
    pub native_select: NativeSelectDefaults,
    pub progress_ring: ProgressRingDefaults,
    pub rating: RatingDefaults,
    pub skeleton: SkeletonDefaults,
    pub sources: SourcesDefaults,
    pub sparkline: SparklineDefaults,
    pub spinner: SpinnerDefaults,
    pub split_button: SplitButtonDefaults,
    pub stack: StackDefaults,
    pub status_dot: StatusDotDefaults,
    pub steps: StepsDefaults,
    pub tag_input: TagInputDefaults,
    pub text: TextDefaults,
    pub thumbnail: ThumbnailDefaults,
    pub toast: ToastDefaults,
    pub toggle_group: ToggleGroupDefaults,
    pub tooltip: TooltipDefaults,
    pub tracker: TrackerDefaults,
    // keep-sorted end
}

/// Registers component option defaults for the current NSH engine.
pub fn set_defaults(defaults: Defaults) {
    if let Some(sig) = try_global::<Defaults>() {
        sig.set(defaults);
    }
}

/// The active component option defaults.
#[must_use]
pub fn defaults() -> Defaults {
    try_global::<Defaults>().map_or_else(Defaults::default, |s| s.get())
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::*;

    fn declared_defaults() -> BTreeMap<&'static str, Vec<&'static str>> {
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
            fab: FabDefaults { size: _, tone: _ },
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
            steps: StepsDefaults { layout: _ },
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
            ("Fab", vec!["size", "tone"]),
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
    fn every_enumerated_option_of_an_nsh_component_has_a_default() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../design/components.json");
        let contract: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(path).expect("contract is readable"))
                .expect("contract is JSON");
        let expected_keys = ["variant", "size", "tone", "shape", "ratio", "layout"];
        let mut from_contract: BTreeMap<String, Vec<String>> = BTreeMap::new();
        for component in contract["components"].as_array().expect("components array") {
            // Either front end of the library: a project has the Rust app's client, the TSX
            // app's, or both.
            let clients = &component["clients"];
            if clients.get("rust-nsh").is_none() && clients.get("ts-nsh").is_none() {
                continue;
            }
            let name = component["name"].as_str().expect("name").to_owned();
            let Some(options) = component["options"].as_object() else {
                continue;
            };
            let mut keys: Vec<String> = options
                .keys()
                .filter(|k| expected_keys.contains(&k.as_str()))
                .cloned()
                .collect();
            keys.sort();
            if !keys.is_empty() {
                from_contract.insert(name, keys);
            }
        }
        let declared: BTreeMap<String, Vec<String>> = declared_defaults()
            .into_iter()
            .map(|(k, v)| (k.to_owned(), v.into_iter().map(str::to_owned).collect()))
            .collect();
        assert_eq!(declared, from_contract);
    }
}
