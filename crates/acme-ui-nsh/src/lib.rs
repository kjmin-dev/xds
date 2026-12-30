//! Acme's Native Shell (NSH) components and the zero-overhead bridge from design tokens to NSH.
//!
//! One crate for every platform NSH draws on: the desktops, where a pointer presses the
//! components, and iOS and Android, where a finger does. [`input`] says which, and the sizes
//! and what opens over the page follow it.
//!
//! `nsh-base` supplies headless, accessible behavior (roving focus, popovers, tooltips, inputs,
//! virtualization); this crate supplies Acme's look by mapping `acme-tokens` directly onto typed
//! `nsh-core` `Styled` builders with `AdaptiveColor` (zero Tailwind string parsing, zero
//! per-widget hover/press signals, and native OS light/dark switching).

#![forbid(unsafe_code)]

mod a11y;
#[cfg(test)]
mod api_contract;
pub mod components;
mod defaults;
mod direction;
mod formats;
mod labels;
pub mod native;
pub mod preview;
mod rows;
mod theme;
mod variants;

/// The components as the NSH module `@acme/ui-nsh`: what a TSX app imports them by
/// ([`native`]). A Rust app takes them from this crate as it does any other.
#[nsh_core::prelude::native_module("@acme/ui-nsh")]
fn native_module(registry: &mut nsh_core::prelude::Registry) {
    registry
        // keep-sorted start
        .register::<native::buttons::Button>()
        .register::<native::buttons::ButtonGroup>()
        .register::<native::buttons::CopyButton>()
        .register::<native::buttons::IconButton>()
        .register::<native::buttons::SplitButton>()
        .register::<native::buttons::ToggleGroup>()
        .register::<native::controls::Checkbox>()
        .register::<native::controls::CheckboxGroup>()
        .register::<native::controls::RadioGroup>()
        .register::<native::controls::Rating>()
        .register::<native::controls::SegmentedControl>()
        .register::<native::controls::Slider>()
        .register::<native::controls::Switch>()
        .register::<native::data_nav::Breadcrumb>()
        .register::<native::data_nav::DescriptionList>()
        .register::<native::data_nav::Pagination>()
        .register::<native::data_nav::Sidebar>()
        .register::<native::data_nav::Splitter>()
        .register::<native::data_nav::Steps>()
        .register::<native::data_nav::Table>()
        .register::<native::data_nav::Tabs>()
        .register::<native::data_nav::Timeline>()
        .register::<native::data_nav::TreeView>()
        .register::<native::feedback::Badge>()
        .register::<native::feedback::Banner>()
        .register::<native::feedback::CountBadge>()
        .register::<native::feedback::Meter>()
        .register::<native::feedback::ProgressBar>()
        .register::<native::feedback::ProgressRing>()
        .register::<native::feedback::Sparkline>()
        .register::<native::feedback::Spinner>()
        .register::<native::feedback::StatusDot>()
        .register::<native::feedback::Toast>()
        .register::<native::feedback::ToastQueue>()
        .register::<native::inputs::Fieldset>()
        .register::<native::inputs::FileUpload>()
        .register::<native::inputs::FormField>()
        .register::<native::inputs::InputGroup>()
        .register::<native::inputs::NumberField>()
        .register::<native::inputs::PinInput>()
        .register::<native::inputs::SearchField>()
        .register::<native::inputs::TagInput>()
        .register::<native::inputs::TextField>()
        .register::<native::media::Avatar>()
        .register::<native::media::AvatarStack>()
        .register::<native::media::Carousel>()
        .register::<native::media::Icon>()
        .register::<native::media::MediaCard>()
        .register::<native::media::Skeleton>()
        .register::<native::media::Thumbnail>()
        .register::<native::navigation::NavigationRail>()
        .register::<native::navigation::TabBar>()
        .register::<native::navigation::TopBar>()
        .register::<native::overlays::AlertDialog>()
        .register::<native::overlays::CommandPalette>()
        .register::<native::overlays::Dialog>()
        .register::<native::overlays::Drawer>()
        .register::<native::overlays::HoverCard>()
        .register::<native::overlays::Menu>()
        .register::<native::overlays::Popover>()
        .register::<native::overlays::Tooltip>()
        .register::<native::pickers::Calendar>()
        .register::<native::pickers::ColorPicker>()
        .register::<native::pickers::Combobox>()
        .register::<native::pickers::DatePicker>()
        .register::<native::pickers::DateRangePicker>()
        .register::<native::pickers::DateTimePicker>()
        .register::<native::pickers::Select>()
        .register::<native::pickers::TimePicker>()
        .register::<native::sheet::BottomSheet>()
        .register::<native::surfaces::Accordion>()
        .register::<native::surfaces::Card>()
        .register::<native::surfaces::Chip>()
        .register::<native::surfaces::ChipBar>()
        .register::<native::surfaces::Collapsible>()
        .register::<native::surfaces::ListRow>()
        .register::<native::surfaces::StatCard>()
        .register::<native::tier2::BarList>()
        .register::<native::tier2::Chart>()
        .register::<native::tier2::Tracker>()
        .register::<native::tier3::AgentApproval>()
        .register::<native::tier3::Conversation>()
        .register::<native::tier3::DiffView>()
        .register::<native::tier3::Message>()
        .register::<native::tier3::PromptInput>()
        .register::<native::tier3::Reasoning>()
        .register::<native::tier3::Sources>()
        .register::<native::tier3::ToolCall>()
        .register::<native::tier4::AppShell>()
        .register::<native::tier4::AspectRatio>()
        .register::<native::tier4::Fab>()
        .register::<native::tier4::FormWizard>()
        .register::<native::tier4::Lightbox>()
        .register::<native::tier4::Menubar>()
        .register::<native::tier4::NativeSelect>()
        .register::<native::tier4::PullToRefresh>()
        .register::<native::tier4::ScrollArea>()
        .register::<native::tier4::SortableList>()
        .register::<native::tier4::Spoiler>()
        .register::<native::tier4::Stack>()
        .register::<native::tier4::SwipeableRow>()
        .register::<native::tier4::Toolbar>()
        .register::<native::tier4::Tour>()
        .register::<native::tier4::TourTarget>()
        .register::<native::tier4::WheelPicker>()
        .register::<native::typography::CodeBlock>()
        .register::<native::typography::Divider>()
        .register::<native::typography::EmptyState>()
        .register::<native::typography::Kbd>()
        .register::<native::typography::Link>()
        .register::<native::typography::SectionHeader>()
        .register::<native::typography::Text>()
        // keep-sorted end
        .module::<native::theme::Theme>();
}

// keep-sorted start
pub use acme_tokens::LabelLocale;
pub use acme_tokens::LocaleDirection;
pub use chrono::NaiveDate;
pub use components::buttons::Button;
pub use components::buttons::ButtonGroup;
pub use components::buttons::ButtonGroupOrientation;
pub use components::buttons::ButtonVariant;
pub use components::buttons::ControlSize;
pub use components::buttons::CopyButton;
pub use components::buttons::CopyButtonSize;
pub use components::buttons::CopyButtonVariant;
pub use components::buttons::IconButton;
pub use components::buttons::SplitButton;
pub use components::buttons::SplitButtonItem;
pub use components::buttons::SplitButtonVariant;
pub use components::buttons::ToggleGroup;
pub use components::buttons::ToggleGroupOption;
pub use components::buttons::button;
pub use components::buttons::icon_button;
pub use components::controls::Checkbox;
pub use components::controls::CheckboxGroup;
pub use components::controls::CheckboxOption;
pub use components::controls::RadioGroup;
pub use components::controls::RadioOption;
pub use components::controls::Rating;
pub use components::controls::SegmentedControl;
pub use components::controls::Slider;
pub use components::controls::Switch;
pub use components::controls::checkbox;
pub use components::controls::switch;
pub use components::data_nav::Breadcrumb;
pub use components::data_nav::BreadcrumbItem;
pub use components::data_nav::DescriptionItem;
pub use components::data_nav::DescriptionList;
pub use components::data_nav::DescriptionListLayout;
pub use components::data_nav::Pagination;
pub use components::data_nav::Sidebar;
pub use components::data_nav::SidebarItem;
pub use components::data_nav::SidebarSection;
pub use components::data_nav::SortDirection;
pub use components::data_nav::Splitter;
pub use components::data_nav::SplitterOrientation;
pub use components::data_nav::SplitterPanel;
pub use components::data_nav::StepItem;
pub use components::data_nav::Steps;
pub use components::data_nav::StepsLayout;
pub use components::data_nav::TabItem;
pub use components::data_nav::Table;
pub use components::data_nav::TableCell;
pub use components::data_nav::TableCellEdit;
pub use components::data_nav::TableColumn;
pub use components::data_nav::TableData;
pub use components::data_nav::TableFilter;
pub use components::data_nav::TableRow;
pub use components::data_nav::TableSort;
pub use components::data_nav::Tabs;
pub use components::data_nav::Timeline;
pub use components::data_nav::TimelineItem;
pub use components::data_nav::TimelineTone;
pub use components::data_nav::TreeNode;
pub use components::data_nav::TreeView;
pub use components::feedback::Badge;
pub use components::feedback::BadgeTone;
pub use components::feedback::Banner;
pub use components::feedback::BannerTone;
pub use components::feedback::CountBadge;
pub use components::feedback::Meter;
pub use components::feedback::MeterTone;
pub use components::feedback::ProgressBar;
pub use components::feedback::ProgressRing;
pub use components::feedback::ProgressRingSize;
pub use components::feedback::QueuedToast;
pub use components::feedback::Sparkline;
pub use components::feedback::SparklineTone;
pub use components::feedback::SparklineVariant;
pub use components::feedback::Spinner;
pub use components::feedback::SpinnerSize;
pub use components::feedback::StatusDot;
pub use components::feedback::StatusDotSize;
pub use components::feedback::StatusDotTone;
pub use components::feedback::Toast;
pub use components::feedback::ToastQueue;
pub use components::feedback::ToastTone;
pub use components::feedback::spinner;
pub use components::glass::Surface;
pub use components::inputs::FieldState;
pub use components::inputs::Fieldset;
pub use components::inputs::FileUpload;
pub use components::inputs::FormField;
pub use components::inputs::InputGroup;
pub use components::inputs::NumberField;
pub use components::inputs::PinInput;
pub use components::inputs::PinInputType;
pub use components::inputs::SearchField;
pub use components::inputs::TagInput;
pub use components::inputs::TagInputSize;
pub use components::inputs::TextField;
pub use components::inputs::UploadFile;
pub use components::inputs::UploadStatus;
pub use components::inputs::format_file_size;
pub use components::media::Avatar;
pub use components::media::AvatarSize;
pub use components::media::AvatarStack;
pub use components::media::Carousel;
pub use components::media::CarouselItem;
pub use components::media::Icon;
pub use components::media::IconSize;
pub use components::media::MediaCard;
pub use components::media::MediaCardLayout;
pub use components::media::Person;
pub use components::media::Skeleton;
pub use components::media::SkeletonShape;
pub use components::media::Thumbnail;
pub use components::media::ThumbnailRatio;
pub use components::media::icon;
pub use components::media::icon_filled;
pub use components::media::initials;
pub use components::navigation::NavigationRail;
pub use components::navigation::NavigationRailItem;
pub use components::navigation::TabBar;
pub use components::navigation::TabBarItem;
pub use components::navigation::TopBar;
pub use components::overlays::AlertDialog;
pub use components::overlays::AlertDialogTone;
pub use components::overlays::CommandPalette;
pub use components::overlays::CommandPaletteItem;
pub use components::overlays::CommandPaletteShortcut;
pub use components::overlays::Dialog;
pub use components::overlays::Drawer;
pub use components::overlays::DrawerSide;
pub use components::overlays::HoverCard;
pub use components::overlays::Menu;
pub use components::overlays::MenuAlign;
pub use components::overlays::MenuEntry;
pub use components::overlays::MenuItem;
pub use components::overlays::MenuTriggerMode;
pub use components::overlays::Popover;
pub use components::overlays::PopoverPlacement;
pub use components::overlays::Submenu;
pub use components::overlays::Tooltip;
pub use components::overlays::TooltipPlacement;
pub use components::overlays::tooltip;
pub use components::pickers::Calendar;
pub use components::pickers::ColorPicker;
pub use components::pickers::Combobox;
pub use components::pickers::DatePicker;
pub use components::pickers::DateRange;
pub use components::pickers::DateRangePicker;
pub use components::pickers::DateTimePicker;
pub use components::pickers::DateTimePickerSize;
pub use components::pickers::Select;
pub use components::pickers::SelectOption;
pub use components::pickers::TimePicker;
pub use components::sheet::BottomSheet;
pub use components::surfaces::Accordion;
pub use components::surfaces::AccordionItem;
pub use components::surfaces::Card;
pub use components::surfaces::Chip;
pub use components::surfaces::ChipBar;
pub use components::surfaces::Collapsible;
pub use components::surfaces::ListRow;
pub use components::surfaces::StatCard;
pub use components::surfaces::StatCardDeltaTone;
pub use components::surfaces::card;
pub use components::tier2::BarList;
pub use components::tier2::BarListItem;
pub use components::tier2::BarListSize;
pub use components::tier2::BarListTone;
pub use components::tier2::Chart;
pub use components::tier2::ChartSeries;
pub use components::tier2::ChartVariant;
pub use components::tier2::Tracker;
pub use components::tier2::TrackerSegment;
pub use components::tier2::TrackerSize;
pub use components::tier2::TrackerTone;
pub use components::tier3::AgentApproval;
pub use components::tier3::AgentApprovalStatus;
pub use components::tier3::AgentApprovalTone;
pub use components::tier3::Conversation;
pub use components::tier3::DiffLine;
pub use components::tier3::DiffLineType;
pub use components::tier3::DiffView;
pub use components::tier3::DiffViewLayout;
pub use components::tier3::Items;
pub use components::tier3::Message;
pub use components::tier3::MessageFeedback;
pub use components::tier3::MessageRole;
pub use components::tier3::PromptAttachment;
pub use components::tier3::PromptInput;
pub use components::tier3::PromptOption;
pub use components::tier3::PromptTrigger;
pub use components::tier3::Reasoning;
pub use components::tier3::ReasoningStep;
pub use components::tier3::ReasoningStepStatus;
pub use components::tier3::SourceItem;
pub use components::tier3::Sources;
pub use components::tier3::SourcesVariant;
pub use components::tier3::ToolCall;
pub use components::tier3::ToolCallStatus;
pub use components::tier4::AppShell;
pub use components::tier4::AppShellSizeClass;
pub use components::tier4::AspectRatio;
pub use components::tier4::AspectRatioPreset;
pub use components::tier4::Fab;
pub use components::tier4::FabAction;
pub use components::tier4::FabSize;
pub use components::tier4::FabTone;
pub use components::tier4::FormWizard;
pub use components::tier4::FormWizardStep;
pub use components::tier4::HapticKind;
pub use components::tier4::Lightbox;
pub use components::tier4::LightboxItem;
pub use components::tier4::Menubar;
pub use components::tier4::MenubarItem;
pub use components::tier4::MenubarMenu;
pub use components::tier4::NativeSelect;
pub use components::tier4::NativeSelectOption;
pub use components::tier4::PullToRefresh;
pub use components::tier4::ScrollArea;
pub use components::tier4::ScrollOrientation;
pub use components::tier4::SizeClass;
pub use components::tier4::SortableList;
pub use components::tier4::SortableListItem;
pub use components::tier4::Spoiler;
pub use components::tier4::Stack;
pub use components::tier4::StackAlign;
pub use components::tier4::StackGap;
pub use components::tier4::StackJustify;
pub use components::tier4::StackLayout;
pub use components::tier4::SwipeAction;
pub use components::tier4::SwipeActionTone;
pub use components::tier4::SwipeableRow;
pub use components::tier4::Toolbar;
pub use components::tier4::ToolbarOrientation;
pub use components::tier4::Tour;
pub use components::tier4::TourStep;
pub use components::tier4::WheelOption;
pub use components::tier4::WheelPicker;
pub use components::tier4::tour_target;
pub use components::tier4::trigger_haptic;
pub use components::typography::CodeBlock;
pub use components::typography::Divider;
pub use components::typography::EmptyState;
pub use components::typography::Kbd;
pub use components::typography::Link;
pub use components::typography::SectionHeader;
pub use components::typography::Text;
pub use components::typography::TextTone;
pub use components::typography::TextVariant;
pub use components::typography::divider;
pub use components::typography::text;
pub use defaults::AgentApprovalDefaults;
pub use defaults::AlertDialogDefaults;
pub use defaults::AspectRatioDefaults;
pub use defaults::AvatarDefaults;
pub use defaults::AvatarStackDefaults;
pub use defaults::BadgeDefaults;
pub use defaults::BannerDefaults;
pub use defaults::BarListDefaults;
pub use defaults::ButtonDefaults;
pub use defaults::CardDefaults;
pub use defaults::ChartDefaults;
pub use defaults::ChipDefaults;
pub use defaults::CopyButtonDefaults;
pub use defaults::DateTimePickerDefaults;
pub use defaults::Defaults;
pub use defaults::DescriptionListDefaults;
pub use defaults::DiffViewDefaults;
pub use defaults::FabDefaults;
pub use defaults::IconButtonDefaults;
pub use defaults::IconDefaults;
pub use defaults::MediaCardDefaults;
pub use defaults::MeterDefaults;
pub use defaults::NativeSelectDefaults;
pub use defaults::ProgressRingDefaults;
pub use defaults::RatingDefaults;
pub use defaults::SkeletonDefaults;
pub use defaults::SourcesDefaults;
pub use defaults::SparklineDefaults;
pub use defaults::SpinnerDefaults;
pub use defaults::SplitButtonDefaults;
pub use defaults::StackDefaults;
pub use defaults::StatusDotDefaults;
pub use defaults::StepsDefaults;
pub use defaults::TagInputDefaults;
pub use defaults::TextDefaults;
pub use defaults::ThumbnailDefaults;
pub use defaults::ToastDefaults;
pub use defaults::ToggleGroupDefaults;
pub use defaults::TooltipDefaults;
pub use defaults::TrackerDefaults;
pub use defaults::defaults;
pub use defaults::set_defaults;
pub use direction::Direction;
pub use direction::DirectionalExt;
pub use direction::direction;
pub use direction::set_direction;
pub use labels::Labels;
pub use labels::direction_for_locale;
pub use labels::labels;
pub use labels::set_labels;
pub use labels::set_locale;
pub use labels::set_locale_tag;
pub use preview::DesignPreview;
pub use preview::PreviewSection;
pub use theme::Input;
pub use theme::TypographyExt;
pub use theme::adaptive;
pub use theme::box_shadow;
pub use theme::color;
pub use theme::contrast;
pub use theme::density;
pub use theme::follow_system_input;
pub use theme::follow_system_mode;
pub use theme::font_weight;
pub use theme::init;
pub use theme::input;
pub use theme::mode;
pub use theme::motion;
pub use theme::motion_tokens;
pub use theme::palette;
pub use theme::reduced_motion;
pub use theme::resolve_color_token;
pub use theme::set_contrast;
pub use theme::set_density;
pub use theme::set_input;
pub use theme::set_mode;
pub use theme::set_more_contrast;
pub use theme::set_motion;
pub use theme::set_theme;
pub use theme::sizes;
pub use theme::theme;
pub use theme::token_color;
pub use variants::BadgeAppearanceSpec;
pub use variants::BadgeToneStyle;
pub use variants::BannerAppearanceSpec;
pub use variants::BannerToneStyle;
pub use variants::ButtonAppearanceSpec;
pub use variants::ButtonBorderWidthRef;
pub use variants::ButtonColorRef;
pub use variants::ButtonDisabledStateSpec;
pub use variants::ButtonRadiusRef;
pub use variants::ButtonSelectedStateSpec;
pub use variants::ButtonShadowRef;
pub use variants::ButtonStateSpec;
pub use variants::ButtonVariantStyle;
pub use variants::CardAppearanceSpec;
pub use variants::CardStateSpec;
pub use variants::CardVariant;
pub use variants::CardVariantStyle;
pub use variants::ChipAppearanceSpec;
pub use variants::ChipDisabledStateSpec;
pub use variants::ChipSelectedStateSpec;
pub use variants::ChipStateSpec;
pub use variants::ChipVariant;
pub use variants::ChipVariantStyle;
pub use variants::CustomBadgeTone;
pub use variants::CustomBannerTone;
pub use variants::CustomButtonVariant;
pub use variants::CustomCardVariant;
pub use variants::CustomChipVariant;
pub use variants::CustomTextVariant;
pub use variants::CustomTooltipVariant;
pub use variants::TextAppearanceSpec;
pub use variants::TextColorRef;
pub use variants::TextFontFamilyRef;
pub use variants::TextFontSizeRef;
pub use variants::TextFontWeightRef;
pub use variants::TextLineHeightRef;
pub use variants::TextVariantStyle;
pub use variants::TooltipAppearanceSpec;
pub use variants::TooltipVariant;
pub use variants::TooltipVariantStyle;
// keep-sorted end

/// The design tokens crate re-exported so apps need no separate dependency on it.
pub use acme_tokens as tokens;

/// Native Shell crates re-exported so apps share the exact pinned NSH version.
pub use nsh_base;
pub use nsh_core;
