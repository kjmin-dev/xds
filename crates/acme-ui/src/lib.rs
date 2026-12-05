//! Acme's GPUI components and the bridge from design tokens to GPUI.
//!
//! GPUI Component supplies behavior (focus, text input, IME); this crate supplies Acme's look by
//! mapping `acme-tokens` onto it. The components draw with the theme registered with the app
//! ([`init`], [`set_theme`]) and take the defaults registered with it ([`set_defaults`]).

#![forbid(unsafe_code)]

mod a11y;
#[cfg(test)]
mod api_contract;
mod breadcrumb;
mod button_variants;
mod checkbox_group;
mod combobox;
mod components;
mod controls;
mod date_picker;
mod date_range_picker;
mod defaults;
mod direction;
mod drawer;
mod labels;
mod link;
mod navigation;
mod number_field;
mod overlays;
mod pagination;
mod pin_input;
mod popover;
mod preview;
mod steps;
mod table;
mod theme;
mod time_picker;
mod toast_queue;

pub use breadcrumb::{Breadcrumb, BreadcrumbItem};
pub use button_variants::{
    ButtonAppearanceSpec, ButtonBorderWidthRef, ButtonColorRef, ButtonDisabledStateSpec,
    ButtonRadiusRef, ButtonSelectedStateSpec, ButtonShadowRef, ButtonStateSpec, ButtonVariantStyle,
    CustomButtonVariant,
};
pub use checkbox_group::CheckboxGroup;
pub use checkbox_group::CheckboxOption;
pub use combobox::Combobox;
pub use components::{
    Badge, BadgeTone, Banner, BannerTone, Button, ButtonVariant, Card, ControlSize, CountBadge,
    EmptyState, MediaCard, MediaCardLayout, SearchField, SectionHeader, Text, TextField, TextTone,
    TextVariant, Thumbnail, ThumbnailRatio, button, card, divider, icon_button, text,
};
pub use controls::{
    Accordion, AccordionItem, Avatar, AvatarSize, AvatarStack, Chip, ChipBar, IconElement,
    IconSize, ListRow, Person, ProgressBar, RadioGroup, RadioOption, SegmentedControl, Skeleton,
    SkeletonShape, Slider, Spinner, SpinnerSize, TabItem, Tabs, checkbox, icon, icon_filled,
    initials, spinner, switch,
};
pub use date_picker::DatePicker;
pub use date_range_picker::{DateRange, DateRangePicker};
pub use defaults::{
    AvatarDefaults, AvatarStackDefaults, BadgeDefaults, BannerDefaults, ButtonDefaults, Defaults,
    IconButtonDefaults, IconDefaults, MediaCardDefaults, SkeletonDefaults, SpinnerDefaults,
    StepsDefaults, TextDefaults, ThumbnailDefaults, defaults, set_defaults,
};
pub use direction::{Direction, DirectionalExt, direction, set_direction};
pub use drawer::Drawer;
pub use drawer::DrawerSide;
pub use labels::{Labels, labels, set_labels};
pub use link::Link;
pub use navigation::{Sidebar, SidebarItem, SidebarSection};
pub use number_field::NumberField;
pub use overlays::{
    Dialog, Menu, MenuAlign, MenuItem, Select, SelectOption, Toast, Tooltip, TooltipPlacement,
    take_tooltip_description, tooltip,
};
pub use pagination::Pagination;
pub use pin_input::PinInput;
pub use pin_input::PinInputType;
pub use popover::{Popover, PopoverPlacement};
pub use preview::{DesignPreview, PreviewOverlay};
pub use steps::StepItem;
pub use steps::Steps;
pub use steps::StepsLayout;
pub use table::{SortDirection, Table, TableColumn, TableRow, TableSort};
pub use theme::{
    TypographyExt, color, contrast, font, init, mode, palette, set_contrast, set_mode,
    set_more_contrast, set_theme, theme,
};
pub use time_picker::TimePicker;
pub use toast_queue::{QueuedToast, TOAST_QUEUE_WAITING, ToastQueue, queue_toast};

/// The date a [`DatePicker`] and a [`DateRangePicker`] take and give, so an app needs no chrono of its own.
pub use chrono::NaiveDate;

/// The design tokens: the [`Theme`](tokens::Theme) type, the default theme and the icons, so an
/// app needs no dependency of its own on the tokens crate.
pub use acme_tokens as tokens;

/// The GPUI Kit these components are built for. GPUI keeps no compatibility between its
/// releases, so the components take and give GPUI's types of exactly this release; an app that
/// reaches GPUI through this path is always on it.
pub use gpui_kit;
