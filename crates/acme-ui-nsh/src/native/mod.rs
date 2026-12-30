//! The components as an NSH module, `@acme/ui-nsh`, for an app whose front end is TSX.
//!
//! NSH draws a TSX app with the same views as a Rust one, and takes a crate's components into
//! its JSX by their props: `nsh` reads the types here and writes their TypeScript declarations
//! for the app. So nothing is drawn twice: each component here makes the one of
//! [`crate::components`] from its props, under the contract's own names (`iconStart`,
//! `onChange`), and a TSX app and a Rust app show the same thing.
//!
//! A component is made again when a prop changes, since the builders take values, not
//! signals. For a value the user changes inside the component (a field's text, a slider's
//! thumb), the value the component reported itself is not such a change ([`controlled`]): an
//! app that keeps what `onChange` gave it and hands it back leaves the component as it is,
//! with its focus and the drag under way. What a container holds stays as it is too: a slot
//! is placed again where the component is made, and the children of an overlay are held
//! across ([`held`]).

use std::collections::VecDeque;
use std::sync::LazyLock;

use acme_tokens as tokens;
use chrono::NaiveDate;
use nsh_core::element::{DECLARATIONS, JsHost, JsIn, JsOwned, PropError, TsTypes};
use nsh_core::prelude::*;

use crate::components::data_nav as nav;
use crate::components::pickers::DateRange;

// keep-sorted start
pub mod buttons;
pub mod controls;
pub mod data_nav;
pub mod feedback;
pub mod inputs;
pub mod media;
pub mod navigation;
pub mod overlays;
pub mod pickers;
pub mod sheet;
pub mod surfaces;
pub mod theme;
pub mod tier2;
pub mod tier3;
pub mod tier4;
pub mod typography;
// keep-sorted end

// What the components' props are made of, by the names TSX knows them by.
// keep-sorted start
pub use crate::components::buttons::ButtonGroupOrientation;
pub use crate::components::buttons::ButtonVariant;
pub use crate::components::buttons::ControlSize;
pub use crate::components::buttons::CopyButtonSize;
pub use crate::components::buttons::CopyButtonVariant;
pub use crate::components::buttons::SplitButtonItem;
pub use crate::components::buttons::SplitButtonVariant;
pub use crate::components::controls::CheckboxOption;
pub use crate::components::controls::RadioOption;
pub use crate::components::data_nav::DescriptionItem;
pub use crate::components::data_nav::DescriptionListLayout;
pub use crate::components::data_nav::SortDirection;
pub use crate::components::data_nav::SplitterOrientation;
pub use crate::components::data_nav::StepItem;
pub use crate::components::data_nav::StepsLayout;
pub use crate::components::data_nav::TableCell;
pub use crate::components::data_nav::TableCellEdit;
pub use crate::components::data_nav::TableColumn;
pub use crate::components::data_nav::TableFilter;
pub use crate::components::data_nav::TableRow;
pub use crate::components::data_nav::TableSort;
pub use crate::components::data_nav::TimelineItem;
pub use crate::components::data_nav::TimelineTone;
pub use crate::components::feedback::BadgeTone;
pub use crate::components::feedback::BannerTone;
pub use crate::components::feedback::MeterTone;
pub use crate::components::feedback::ProgressRingSize;
pub use crate::components::feedback::QueuedToast;
pub use crate::components::feedback::SparklineTone;
pub use crate::components::feedback::SparklineVariant;
pub use crate::components::feedback::SpinnerSize;
pub use crate::components::feedback::StatusDotSize;
pub use crate::components::feedback::StatusDotTone;
pub use crate::components::feedback::ToastTone;
pub use crate::components::glass::Surface;
pub use crate::components::inputs::PinInputType;
pub use crate::components::inputs::TagInputSize;
pub use crate::components::inputs::UploadFile;
pub use crate::components::inputs::UploadStatus;
pub use crate::components::media::AvatarSize;
pub use crate::components::media::IconSize;
pub use crate::components::media::MediaCardLayout;
pub use crate::components::media::Person;
pub use crate::components::media::SkeletonShape;
pub use crate::components::media::ThumbnailRatio;
pub use crate::components::overlays::AlertDialogTone;
pub use crate::components::overlays::DrawerSide;
pub use crate::components::overlays::MenuAlign;
pub use crate::components::overlays::MenuTriggerMode;
pub use crate::components::overlays::PopoverPlacement;
pub use crate::components::overlays::TooltipPlacement;
pub use crate::components::pickers::DateTimePickerSize;
pub use crate::components::pickers::SelectOption;
pub use crate::components::surfaces::StatCardDeltaTone;
pub use crate::components::tier2::BarListItem;
pub use crate::components::tier2::BarListSize;
pub use crate::components::tier2::BarListTone;
pub use crate::components::tier2::ChartSeries;
pub use crate::components::tier2::ChartVariant;
pub use crate::components::tier2::TrackerSegment;
pub use crate::components::tier2::TrackerSize;
pub use crate::components::tier2::TrackerTone;
pub use crate::components::tier3::AgentApprovalStatus;
pub use crate::components::tier3::AgentApprovalTone;
pub use crate::components::tier3::DiffLine;
pub use crate::components::tier3::DiffLineType;
pub use crate::components::tier3::DiffViewLayout;
pub use crate::components::tier3::MessageFeedback;
pub use crate::components::tier3::MessageRole;
pub use crate::components::tier3::PromptAttachment;
pub use crate::components::tier3::PromptOption;
pub use crate::components::tier3::PromptTrigger;
pub use crate::components::tier3::ReasoningStep;
pub use crate::components::tier3::ReasoningStepStatus;
pub use crate::components::tier3::SourceItem;
pub use crate::components::tier3::SourcesVariant;
pub use crate::components::tier3::ToolCallStatus;
pub use crate::components::tier4::AspectRatioPreset;
pub use crate::components::tier4::FabSize;
pub use crate::components::tier4::FabTone;
pub use crate::components::tier4::FormWizardStep;
pub use crate::components::tier4::HapticKind;
pub use crate::components::tier4::LightboxItem;
pub use crate::components::tier4::MenubarItem;
pub use crate::components::tier4::MenubarMenu;
pub use crate::components::tier4::NativeSelectOption;
pub use crate::components::tier4::ScrollOrientation;
pub use crate::components::tier4::SortableListItem;
pub use crate::components::tier4::StackAlign;
pub use crate::components::tier4::StackGap;
pub use crate::components::tier4::StackJustify;
pub use crate::components::tier4::StackLayout;
pub use crate::components::tier4::SwipeActionTone;
pub use crate::components::tier4::ToolbarOrientation;
pub use crate::components::tier4::TourStep;
pub use crate::components::tier4::WheelOption;
pub use crate::components::typography::TextTone;
pub use crate::components::typography::TextVariant;
pub use crate::variants::CardVariant;
pub use crate::variants::ChipVariant;
pub use crate::variants::TooltipVariant;
// keep-sorted end

/// Icons sorted by their string name once so `IconName::from_js` resolves in O(log n) instead of
/// scanning every icon linearly on each JS prop decode.
static ICONS_BY_NAME: LazyLock<Box<[(&'static str, tokens::Icon)]>> = LazyLock::new(|| {
    let mut entries: Vec<(&'static str, tokens::Icon)> = tokens::Icon::ALL
        .iter()
        .map(|&icon| (icon.name(), icon))
        .collect();
    entries.sort_unstable_by_key(|(name, _)| *name);
    entries.into_boxed_slice()
});

/// An icon of the design system, by the name of its file in `design/icons` (`"arrow-down"`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct IconName(pub tokens::Icon);

impl Default for IconName {
    /// What a prop holds before the app gives it an icon; a required prop is always given.
    fn default() -> Self {
        Self(tokens::Icon::ALL[0])
    }
}

impl JsValue for IconName {
    fn ts_type(types: &mut TsTypes) -> String {
        if !DECLARATIONS {
            return String::new();
        }
        types.declare("IconName", |_| {
            let names: Vec<String> = tokens::Icon::ALL
                .iter()
                .map(|icon| format!("{:?}", icon.name()))
                .collect();
            format!(
                "/** An icon of the design system, by its name. */\nexport type IconName = {};",
                names.join(" | ")
            )
        })
    }

    fn from_js(value: JsIn<'_>) -> Result<Self, PropError> {
        let name = value.as_string();
        name.as_deref()
            .and_then(|name| {
                ICONS_BY_NAME
                    .binary_search_by_key(&name, |(key, _)| *key)
                    .ok()
                    .map(|idx| Self(ICONS_BY_NAME[idx].1))
            })
            .ok_or_else(|| value.expected("the name of an icon"))
    }

    fn to_js<'a>(&self, host: &'a dyn JsHost) -> Result<JsOwned<'a>, PropError> {
        Ok(JsOwned::new(host, host.new_string(self.0.name())?))
    }
}

/// A day of the calendar as TSX writes it: `"2026-06-15"`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Day(pub NaiveDate);

impl JsValue for Day {
    fn ts_type(_: &mut TsTypes) -> String {
        "string".into()
    }

    fn from_js(value: JsIn<'_>) -> Result<Self, PropError> {
        value
            .as_string()
            .and_then(|text| NaiveDate::parse_from_str(&text, "%Y-%m-%d").ok())
            .map(Self)
            .ok_or_else(|| value.expected("a day as \"YYYY-MM-DD\""))
    }

    fn to_js<'a>(&self, host: &'a dyn JsHost) -> Result<JsOwned<'a>, PropError> {
        Ok(JsOwned::new(
            host,
            host.new_string(&self.0.format("%Y-%m-%d").to_string())?,
        ))
    }
}

/// A range of days, both ends in it.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, JsObject)]
pub struct DayRange {
    /// Its first day.
    pub start: Day,
    /// Its last day.
    pub end: Day,
}

impl From<DayRange> for DateRange {
    fn from(range: DayRange) -> Self {
        Self {
            start: range.start.0,
            end: range.end.0,
        }
    }
}

impl From<DateRange> for DayRange {
    fn from(range: DateRange) -> Self {
        Self {
            start: Day(range.start),
            end: Day(range.end),
        }
    }
}

/// A place of a tab bar.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct TabBarItem {
    /// Names the place in `value`.
    pub value: SharedString,
    /// What it is called.
    pub label: SharedString,
    /// Its icon.
    pub icon: IconName,
}

impl From<TabBarItem> for crate::components::navigation::TabBarItem {
    fn from(item: TabBarItem) -> Self {
        Self::new(item.value, item.label, item.icon.0)
    }
}

/// A place of a navigation rail.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct NavigationRailItem {
    /// Names the place in `value`.
    pub value: SharedString,
    /// What it is called.
    pub label: SharedString,
    /// Its icon.
    pub icon: IconName,
}

impl From<NavigationRailItem> for crate::components::navigation::NavigationRailItem {
    fn from(item: NavigationRailItem) -> Self {
        Self::new(item.value, item.label, item.icon.0)
    }
}

/// A command of a command palette.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct CommandPaletteItem {
    /// What `onSelect` reports.
    pub id: SharedString,
    /// What it is called.
    pub label: SharedString,
    /// The group it is listed under.
    pub group: Option<SharedString>,
    /// The keys that run it, shown beside it.
    pub shortcut: Option<SharedString>,
    /// Its icon.
    pub icon: Option<IconName>,
    /// It cannot be chosen.
    #[prop(default)]
    pub disabled: bool,
}

impl From<CommandPaletteItem> for crate::components::overlays::CommandPaletteItem {
    fn from(item: CommandPaletteItem) -> Self {
        Self {
            id: item.id,
            label: item.label,
            group: item.group,
            shortcut: item.shortcut,
            icon: item.icon.map(|icon| icon.0),
            disabled: item.disabled,
        }
    }
}

/// An option of a toggle group.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct ToggleGroupOption {
    /// Names the option in `values`.
    pub value: SharedString,
    /// What it is called.
    pub label: SharedString,
    /// An icon in place of the label, which then names it.
    pub icon: Option<IconName>,
    /// It cannot be chosen.
    #[prop(default)]
    pub disabled: bool,
}

impl From<ToggleGroupOption> for crate::components::buttons::ToggleGroupOption {
    fn from(option: ToggleGroupOption) -> Self {
        Self {
            value: option.value,
            label: option.label,
            icon: option.icon.map(|icon| icon.0),
            disabled: option.disabled,
        }
    }
}

/// A row of a tree, with the rows under it.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct TreeNode {
    /// Names the row in `expanded` and `selected`.
    pub id: SharedString,
    /// What it is called.
    pub label: SharedString,
    /// Its icon.
    pub icon: Option<IconName>,
    /// The rows under it.
    #[prop(default)]
    pub children: Vec<Self>,
}

impl From<TreeNode> for nav::TreeNode {
    fn from(item: TreeNode) -> Self {
        Self {
            id: item.id,
            label: item.label,
            icon: item.icon.map(|icon| icon.0),
            children: item.children.into_iter().map(Into::into).collect(),
        }
    }
}

/// A place of a sidebar.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct SidebarItem {
    /// Names the place in `value`.
    pub value: SharedString,
    /// What it is called.
    pub label: SharedString,
    /// Its icon.
    pub icon: Option<IconName>,
    /// A count or a word at its end.
    pub badge: Option<SharedString>,
}

/// A group of a sidebar's places.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct SidebarSection {
    /// What the group is called, over its places.
    pub title: Option<SharedString>,
    /// Its places.
    pub items: Vec<SidebarItem>,
}

impl From<SidebarSection> for nav::SidebarSection {
    fn from(section: SidebarSection) -> Self {
        Self {
            title: section.title,
            items: section
                .items
                .into_iter()
                .map(|place| nav::SidebarItem {
                    value: place.value,
                    label: place.label,
                    icon: place.icon.map(|icon| icon.0),
                    badge: place.badge,
                })
                .collect(),
        }
    }
}

/// A prop the component also reports through an event, and whose value it holds itself while
/// the user changes it: the text of a field, the thumb of a slider, the handle of a splitter.
///
/// The app hears the event, keeps the value and gives it back as the prop. That must not make
/// the component again, or a field would lose its focus at every key and a slider its drag:
/// [`Controlled::get`] is news only when the prop is not one of the values the component said.
/// (A component that draws only what it is given, as a checkbox does, reads its prop as it is:
/// the value coming back is what draws the change.)
pub(crate) struct Controlled<T: 'static> {
    prop: Prop<T>,
    said: Stored<VecDeque<T>>,
    news: Memo<u32>,
}

impl<T> Clone for Controlled<T> {
    fn clone(&self) -> Self {
        *self
    }
}

impl<T> Copy for Controlled<T> {}

/// How many values a component says before the app gives the first back: more than a burst of
/// keys or a drag's moves between two frames.
const SAID: usize = 64;

/// `prop` as a [`Controlled`] one.
pub(crate) fn controlled<T: Clone + PartialEq + 'static>(prop: Prop<T>) -> Controlled<T> {
    let said = stored(VecDeque::<T>::new());
    let count = stored(0_u32);
    let news = computed(move || {
        let value = prop.get();
        // The values come back in the order they were said, each some time after: three keys
        // are said before the first is given back. So what comes back is an echo when it is
        // any of those still waiting, and the ones said before it were skipped on the way.
        let echo = said.with(|said| {
            let at = said.iter().position(|told| *told == value);
            match at {
                Some(at) => drop(said.drain(..=at)),
                None => said.clear(),
            }
            at.is_some()
        });
        if !echo {
            count.with(|count| *count = count.wrapping_add(1));
        }
        count.get()
    });
    Controlled { prop, said, news }
}

impl<T: Clone + PartialEq + 'static> Controlled<T> {
    /// The prop's value, read so that only a value from outside the component is a change.
    pub(crate) fn get(&self) -> T {
        self.news.get();
        self.prop.get_untracked()
    }

    /// Remembers what the component is about to report.
    pub(crate) fn said(&self, value: T) {
        self.said.with(|said| {
            if said.len() == SAID {
                said.pop_front();
            }
            said.push_back(value);
        });
    }
}

/// What the app's function draws for `value`, or nothing while the app gives none.
pub(crate) fn rendered<T: JsValue + Clone + PartialEq + 'static>(
    renderer: Option<&Renderer<T>>,
    key: impl Into<SharedString>,
    value: T,
) -> AnyElement {
    renderer.map_or_else(
        || view().into_element(),
        |renderer| renderer.render(key, value).into_element(),
    )
}

/// The app's JSX children for a component that is made again when a prop changes.
///
/// A view places its children once, so they are made here once and held under a key: each time
/// the component is made, [`Renderer::render`] moves them to where it places them now. They are
/// released while it places them nowhere (a closed popover), and made again when it does.
pub(crate) fn held(children: Prop<Children>) -> Renderer<bool> {
    Renderer::new(move |_| children.get_untracked())
}

/// Where a component places the children [`held`] for it.
pub(crate) fn place(children: &Renderer<bool>) -> AnyElement {
    children.render("children", true).into_element()
}

/// A slot's content where a builder takes an element: nothing until the app fills it.
pub(crate) fn slot(prop: Prop<Option<Slot>>) -> AnyElement {
    prop.place(|slot| slot)
}

/// A small count from the number TSX gives, held to what the builder can take.
pub(crate) fn small(value: u32) -> u8 {
    u8::try_from(value).unwrap_or(u8::MAX)
}

/// The two ends of a range slider from the list TSX gives.
pub(crate) fn pair(values: &[f64]) -> (f64, f64) {
    let low = values.first().copied().unwrap_or_default();
    (low, values.get(1).copied().unwrap_or(low))
}
