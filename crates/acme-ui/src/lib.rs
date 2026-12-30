//! Acme's GPUI components and the bridge from design tokens to GPUI.
//!
//! GPUI Component supplies behavior (focus, text input, IME); this crate supplies Acme's look by
//! mapping `acme-tokens` onto it. The components draw with the theme registered with the app
//! ([`init`], [`set_theme`]) and take the defaults registered with it ([`set_defaults`]).

#![forbid(unsafe_code)]

mod a11y;
mod agent_approval;
mod alert_dialog;
#[cfg(test)]
mod api_contract;
mod app_shell;
mod aspect_ratio;
mod bar_list;
pub mod base;
mod breadcrumb;
mod button_group;
mod button_variants;
mod calendar;
mod calendar_locale;
mod carousel;
mod chart;
mod checkbox;
mod checkbox_group;
mod choices;
mod code_block;
mod collapsible;
mod color_picker;
mod combobox;
mod command_palette;
mod components;
mod controls;
mod conversation;
mod copy_button;
mod date_picker;
mod date_range_picker;
mod date_time_picker;
mod defaults;
mod description_list;
mod diff_view;
mod direction;
mod disclosure;
mod drawer;
mod fieldset;
mod file_upload;
mod form_field;
mod form_wizard;
mod hover_card;
mod input_group;
mod kbd;
mod labels;
mod lightbox;
mod link;
mod menubar;
mod message;
mod meter;
mod modal;
mod native_select;
mod navigation;
mod number_field;
mod overlays;
mod pagination;
mod pin_input;
mod pinned;
mod popover;
mod preview;
mod progress_ring;
mod prompt_input;
mod rating;
mod reasoning;
mod scroll_area;
mod selectable_text;
mod sortable_list;
mod sources;
mod sparkline;
mod split_button;
mod splitter;
mod spoiler;
mod srgb;
mod stack;
mod stat_card;
mod status_dot;
mod step_count;
mod steps;
mod submenus;
mod table;
mod table_data;
mod tag_input;
mod theme;
mod time_picker;
mod timeline;
mod toast_queue;
mod toggle_group;
mod tool_call;
mod toolbar;
mod tour;
mod tour_target;
mod tracker;
mod tree_view;
mod virtual_rows;

pub use acme_tokens::{LabelLocale, LocaleDirection};
pub use agent_approval::AgentApproval;
pub use agent_approval::AgentApprovalStatus;
pub use agent_approval::AgentApprovalTone;
pub use alert_dialog::{AlertDialog, AlertDialogTone};
pub use app_shell::AppShell;
pub use app_shell::AppShellSizeClass;
pub use app_shell::SizeClass;
pub use aspect_ratio::AspectRatio;
pub use aspect_ratio::AspectRatioValue;
pub use bar_list::BarList;
pub use bar_list::BarListItem;
pub use bar_list::BarListSize;
pub use bar_list::BarListTone;
pub use base::take_tooltip_description;
pub use breadcrumb::{Breadcrumb, BreadcrumbItem};
pub use button_group::{ButtonGroup, ButtonGroupOrientation};
pub use button_variants::{
    BadgeAppearanceSpec, BadgeToneStyle, BannerAppearanceSpec, BannerToneStyle,
    ButtonAppearanceSpec, ButtonBorderWidthRef, ButtonColorRef, ButtonDisabledStateSpec,
    ButtonRadiusRef, ButtonSelectedStateSpec, ButtonShadowRef, ButtonStateSpec, ButtonVariantStyle,
    CardAppearanceSpec, CardStateSpec, CardVariant, CardVariantStyle, ChipAppearanceSpec,
    ChipDisabledStateSpec, ChipSelectedStateSpec, ChipStateSpec, ChipVariant, ChipVariantStyle,
    CustomBadgeTone, CustomBannerTone, CustomButtonVariant, CustomCardVariant, CustomChipVariant,
    CustomTextVariant, CustomTooltipVariant, TextAppearanceSpec, TextColorRef, TextFontFamilyRef,
    TextFontSizeRef, TextFontWeightRef, TextLineHeightRef, TextVariantStyle, TooltipAppearanceSpec,
    TooltipVariant, TooltipVariantStyle,
};
pub use calendar::Calendar;
pub use carousel::{Carousel, CarouselItem};
pub use chart::Chart;
pub use chart::ChartSeries;
pub use chart::ChartVariant;
pub use checkbox::{Checkbox, checkbox};
pub use checkbox_group::CheckboxGroup;
pub use checkbox_group::CheckboxOption;
pub use code_block::CodeBlock;
pub use collapsible::Collapsible;
pub use color_picker::ColorPicker;
pub use combobox::Combobox;
pub use command_palette::{CommandPalette, CommandPaletteItem};
pub use components::{
    Badge, BadgeTone, Banner, BannerTone, Button, ButtonVariant, Card, ControlSize, CountBadge,
    EmptyState, MediaCard, MediaCardLayout, SearchField, SectionHeader, Text, TextField, TextTone,
    TextVariant, Thumbnail, ThumbnailRatio, button, card, divider, icon_button, text,
};
pub use controls::{
    Accordion, AccordionItem, Avatar, AvatarSize, AvatarStack, Chip, ChipBar, IconElement,
    IconSize, ListRow, Person, ProgressBar, RadioGroup, RadioOption, SegmentedControl, Skeleton,
    SkeletonShape, Slider, Spinner, SpinnerSize, TabItem, Tabs, icon, icon_filled, initials,
    spinner, switch,
};
pub use conversation::Conversation;
pub use copy_button::{CopyButton, CopyButtonSize, CopyButtonVariant};
pub use date_picker::DatePicker;
pub use date_range_picker::{DateRange, DateRangePicker};
pub use date_time_picker::{DateTimePicker, DateTimePickerSize};
pub use defaults::AgentApprovalDefaults;
pub use defaults::AspectRatioDefaults;
pub use defaults::BarListDefaults;
pub use defaults::ChartDefaults;
pub use defaults::DiffViewDefaults;
pub use defaults::NativeSelectDefaults;
pub use defaults::RatingDefaults;
pub use defaults::SourcesDefaults;
pub use defaults::StackDefaults;
pub use defaults::TrackerDefaults;
pub use defaults::{
    AlertDialogDefaults, AvatarDefaults, AvatarStackDefaults, BadgeDefaults, BannerDefaults,
    ButtonDefaults, CardDefaults, ChipDefaults, CopyButtonDefaults, DateTimePickerDefaults,
    Defaults, DescriptionListDefaults, IconButtonDefaults, IconDefaults, MediaCardDefaults,
    MeterDefaults, ProgressRingDefaults, SkeletonDefaults, SparklineDefaults, SpinnerDefaults,
    SplitButtonDefaults, StatusDotDefaults, StepsDefaults, TagInputDefaults, TextDefaults,
    ThumbnailDefaults, ToastDefaults, ToggleGroupDefaults, TooltipDefaults, defaults, set_defaults,
};
pub use description_list::{DescriptionItem, DescriptionList, DescriptionListLayout};
pub use diff_view::DiffLine;
pub use diff_view::DiffLineKind;
pub use diff_view::DiffView;
pub use diff_view::DiffViewLayout;
pub use direction::{Direction, DirectionalExt, direction, set_direction};
pub use drawer::Drawer;
pub use drawer::DrawerSide;
pub use fieldset::Fieldset;
pub use file_upload::FileUpload;
pub use file_upload::UploadFile;
pub use file_upload::UploadStatus;
pub use file_upload::format_file_size;
pub use form_field::FormField;
pub use form_wizard::FormWizard;
pub use form_wizard::FormWizardStep;
pub use hover_card::HoverCard;
pub use input_group::InputGroup;
pub use kbd::Kbd;
pub use labels::{Labels, direction_for_locale, labels, set_labels, set_locale, set_locale_tag};
pub use lightbox::Lightbox;
pub use lightbox::LightboxItem;
pub use link::Link;
pub use menubar::Menubar;
pub use menubar::MenubarItem;
pub use menubar::MenubarMenu;
pub use message::Message;
pub use message::MessageFeedback;
pub use message::MessageRole;
pub use meter::{Meter, MeterTone};
pub use native_select::NativeSelect;
pub use native_select::NativeSelectOption;
pub use native_select::NativeSelectSize;
pub use navigation::{Sidebar, SidebarItem, SidebarSection};
pub use number_field::NumberField;
pub use overlays::{
    Dialog, Menu, MenuAlign, MenuItem, MenuTriggerMode, Select, SelectOption, Submenu, Toast,
    ToastTone, Tooltip, TooltipPlacement, tooltip,
};
pub use pagination::Pagination;
pub use pin_input::PinInput;
pub use pin_input::PinInputType;
pub use popover::{Popover, PopoverPlacement};
pub use preview::{DesignPreview, PreviewOverlay};
pub use progress_ring::ProgressRing;
pub use progress_ring::ProgressRingSize;
pub use prompt_input::PromptAttachment;
pub use prompt_input::PromptInput;
pub use prompt_input::PromptOption;
pub use rating::Rating;
pub use reasoning::Reasoning;
pub use reasoning::ReasoningStep;
pub use reasoning::ReasoningStepStatus;
pub use scroll_area::ScrollArea;
pub use scroll_area::ScrollOrientation;
pub use sortable_list::SortableList;
pub use sortable_list::SortableListItem;
pub use sources::SourceItem;
pub use sources::Sources;
pub use sources::SourcesVariant;
pub use sparkline::{Sparkline, SparklineTone, SparklineVariant};
pub use split_button::{SplitButton, SplitButtonItem, SplitButtonVariant};
pub use splitter::Splitter;
pub use splitter::SplitterPanel;
pub use spoiler::Spoiler;
pub use stack::Stack;
pub use stack::StackAlign;
pub use stack::StackGap;
pub use stack::StackJustify;
pub use stack::StackLayout;
pub use stat_card::{StatCard, StatCardDeltaTone};
pub use status_dot::{StatusDot, StatusDotSize, StatusDotTone};
pub use steps::StepItem;
pub use steps::Steps;
pub use steps::StepsLayout;
pub use table::TableCell;
pub use table::TableCellEdit;
pub use table::TableFilter;
pub use table::{SortDirection, Table, TableColumn, TableRow, TableRows, TableSort};
pub use table_data::TableData;
pub use tag_input::{TagInput, TagInputSize};
pub use theme::{
    TypographyExt, color, contrast, density, font, init, mode, motion, motion_tokens, palette,
    reduced_motion, set_contrast, set_density, set_mode, set_more_contrast, set_motion, set_theme,
    sizes, theme,
};
pub use time_picker::TimePicker;
pub use timeline::{Timeline, TimelineItem, TimelineTone};
pub use toast_queue::{QueuedToast, TOAST_QUEUE_WAITING, ToastQueue, queue_toast};
pub use toggle_group::ToggleGroup;
pub use toggle_group::ToggleGroupOption;
pub use tool_call::ToolCall;
pub use tool_call::ToolCallStatus;
pub use toolbar::Toolbar;
pub use toolbar::ToolbarOrientation;
pub use tour::Tour;
pub use tour_target::TourStep;
pub use tour_target::TourTarget;
pub use tour_target::tour_target;
pub use tracker::Tracker;
pub use tracker::TrackerSegment;
pub use tracker::TrackerSize;
pub use tracker::TrackerTone;
pub use tree_view::TreeNode;
pub use tree_view::TreeView;

/// The date a [`DatePicker`] and a [`DateRangePicker`] take and give, so an app needs no chrono of its own.
pub use chrono::NaiveDate;

/// The design tokens: the [`Theme`](tokens::Theme) type, the default theme and the icons, so an
/// app needs no dependency of its own on the tokens crate.
pub use acme_tokens as tokens;

/// The GPUI Kit these components are built for. GPUI keeps no compatibility between its
/// releases, so the components take and give GPUI's types of exactly this release; an app that
/// reaches GPUI through this path is always on it.
pub use gpui_kit;
