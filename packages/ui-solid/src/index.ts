// Acme's web components for Solid. Apps import from here and from nowhere else, so the parts
// underneath (Zag.js for behavior, @acme/ui-core for the classes and the stylesheet) can change
// without touching a screen.
//
// The React components are in @acme/ui, the Vue ones in @acme/ui-vue, the Svelte ones in
// @acme/ui-svelte, the React Native ones in @acme/ui-native, the GPUI ones in the acme-ui crate and
// the Compose ones under kotlin/ui. All of them take the same variants, sizes and tones, and draw
// them from the same design tokens.

// Every component takes `class`, `style`, `id` and `data-*` attributes for its root element,
// which also carries the component's root part, `acme-` and its name in kebab case
// (`acme-icon-button`). `Defaults` gives the components inside it the options an app leaves out.

// keep-sorted start block=yes by_regex=['from "([^"]+)"']
export { Accordion, type AccordionItem, type AccordionProps } from "./Accordion.tsx";
export {
  AgentApproval,
  type AgentApprovalProps,
  type AgentApprovalStatus,
  type AgentApprovalTone,
} from "./AgentApproval.tsx";
export { AlertDialog, type AlertDialogProps, type AlertDialogTone } from "./AlertDialog.tsx";
export { AppShell, type AppShellProps, type AppShellSizeClass } from "./AppShell.tsx";
export { AspectRatio, type AspectRatioProps, type AspectRatioValue } from "./AspectRatio.tsx";
export { Avatar, type AvatarProps, type AvatarSize } from "./Avatar.tsx";
export { AvatarStack, type AvatarStackProps } from "./AvatarStack.tsx";
export {
  Badge,
  type BadgeAppearanceSpec,
  type BadgeBorderWidthRef,
  type BadgeColorRef,
  type BadgeProps,
  type BadgeTone,
  type BadgeToneStyle,
  type CustomBadgeTone,
  defineBadgeTone,
  isCustomBadgeTone,
} from "./Badge.tsx";
export {
  Banner,
  type BannerAppearanceSpec,
  type BannerBorderWidthRef,
  type BannerColorRef,
  type BannerProps,
  type BannerTone,
  type BannerToneStyle,
  type CustomBannerTone,
  defineBannerTone,
  isCustomBannerTone,
} from "./Banner.tsx";
export {
  BarList,
  type BarListItem,
  type BarListProps,
  type BarListRow,
  type BarListSize,
  type BarListTone,
} from "./BarList.tsx";
export { Breadcrumb, type BreadcrumbItem, type BreadcrumbProps } from "./Breadcrumb.tsx";
export {
  Button,
  type ButtonAppearanceSpec,
  type ButtonBorderWidthRef,
  type ButtonColorRef,
  type ButtonDisabledStateSpec,
  type ButtonProps,
  type ButtonRadiusRef,
  type ButtonSelectedStateSpec,
  type ButtonShadowRef,
  type ButtonStateSpec,
  type ButtonVariant,
  type ButtonVariantStyle,
  type ControlSize,
  type CustomButtonVariant,
  defineButtonVariant,
  isCustomButtonVariant,
} from "./Button.tsx";
export { ButtonGroup, type ButtonGroupOrientation, type ButtonGroupProps } from "./ButtonGroup.tsx";
export { Calendar, type CalendarProps } from "./Calendar.tsx";
export {
  Card,
  type CardAppearanceSpec,
  type CardBorderWidthRef,
  type CardColorRef,
  type CardProps,
  type CardRadiusRef,
  type CardShadowRef,
  type CardStateSpec,
  type CardVariant,
  type CardVariantStyle,
  type CustomCardVariant,
  defineCardVariant,
  isCustomCardVariant,
} from "./Card.tsx";
export { Carousel, type CarouselProps } from "./Carousel.tsx";
export {
  Chart,
  type ChartColorIndex,
  type ChartProps,
  type ChartSeries,
  type ChartVariant,
} from "./Chart.tsx";
export { Checkbox, type CheckboxProps } from "./Checkbox.tsx";
export { CheckboxGroup, type CheckboxGroupProps, type CheckboxOption } from "./CheckboxGroup.tsx";
export {
  Chip,
  type ChipAppearanceSpec,
  type ChipBorderWidthRef,
  type ChipColorRef,
  type ChipDisabledStateSpec,
  type ChipProps,
  type ChipRadiusRef,
  type ChipSelectedStateSpec,
  type ChipStateSpec,
  type ChipVariant,
  type ChipVariantStyle,
  type CustomChipVariant,
  defineChipVariant,
  isCustomChipVariant,
} from "./Chip.tsx";
export { ChipBar, type ChipBarProps } from "./ChipBar.tsx";
export { CodeBlock, type CodeBlockProps } from "./CodeBlock.tsx";
export { Collapsible, type CollapsibleProps } from "./Collapsible.tsx";
export { ColorPicker, type ColorPickerProps } from "./ColorPicker.tsx";
export { Combobox, type ComboboxProps } from "./Combobox.tsx";
export {
  CommandPalette,
  type CommandPaletteItem,
  type CommandPaletteProps,
} from "./CommandPalette.tsx";
export { Conversation, type ConversationProps } from "./Conversation.tsx";
export {
  CopyButton,
  type CopyButtonProps,
  type CopyButtonSize,
  type CopyButtonVariant,
} from "./CopyButton.tsx";
export { CountBadge, type CountBadgeProps } from "./CountBadge.tsx";
export { DatePicker, type DatePickerProps, type IsoDate } from "./DatePicker.tsx";
export { type DateRange, DateRangePicker, type DateRangePickerProps } from "./DateRangePicker.tsx";
export {
  DateTimePicker,
  type DateTimePickerProps,
  type DateTimePickerSize,
} from "./DateTimePicker.tsx";
export { type ComponentDefaults, Defaults, type DefaultsProps } from "./Defaults.tsx";
export {
  type DescriptionItem,
  DescriptionList,
  type DescriptionListLayout,
  type DescriptionListProps,
} from "./DescriptionList.tsx";
export { Dialog, type DialogProps } from "./Dialog.tsx";
export {
  type DiffLine,
  type DiffLineType,
  type DiffSplitRow,
  DiffView,
  type DiffViewLayout,
  type DiffViewProps,
} from "./DiffView.tsx";
export { Divider, type DividerProps } from "./Divider.tsx";
export { Drawer, type DrawerProps } from "./Drawer.tsx";
export { EmptyState, type EmptyStateProps } from "./EmptyState.tsx";
export { Fieldset, type FieldsetProps } from "./Fieldset.tsx";
export { FileUpload, type FileUploadProps, type UploadFile } from "./FileUpload.tsx";
export { FormField, type FormFieldProps } from "./FormField.tsx";
export { FormWizard, type FormWizardProps, type FormWizardStep } from "./FormWizard.tsx";
export { HoverCard, type HoverCardProps } from "./HoverCard.tsx";
export { Icon, type IconProps } from "./Icon.tsx";
export { IconButton, type IconButtonProps } from "./IconButton.tsx";
export { InputGroup, type InputGroupProps } from "./InputGroup.tsx";
export { Kbd, type KbdProps } from "./Kbd.tsx";
export {
  type ComponentLabels,
  directionForLocale,
  LABEL_LOCALES,
  type LabelLocale,
  LABELS_BY_LOCALE,
  Labels,
  type LabelsProps,
  LOCALE_DIRECTION,
  type LocaleDirection,
  labelsForLocale,
  resolveLabelLocale,
} from "./Labels.tsx";
export { Lightbox, type LightboxItem, type LightboxProps } from "./Lightbox.tsx";
export { Link, type LinkProps } from "./Link.tsx";
export { ListRow, type ListRowProps } from "./ListRow.tsx";
export { MediaCard, type MediaCardProps } from "./MediaCard.tsx";
export { Menu, type MenuItem, type MenuProps } from "./Menu.tsx";
export { Menubar, type MenubarItem, type MenubarMenu, type MenubarProps } from "./Menubar.tsx";
export { Message, type MessageFeedback, type MessageProps, type MessageRole } from "./Message.tsx";
export { Meter, type MeterProps, type MeterTone } from "./Meter.tsx";
export {
  NativeSelect,
  type NativeSelectOption,
  type NativeSelectProps,
  type NativeSelectSize,
} from "./NativeSelect.tsx";
export { NumberField, type NumberFieldProps } from "./NumberField.tsx";
export {
  OverlayContainer,
  type OverlayContainerProps,
  type OverlayContainerTarget,
} from "./OverlayContainer.tsx";
export { Pagination, type PaginationProps } from "./Pagination.tsx";
export { PinInput, type PinInputProps } from "./PinInput.tsx";
export { Popover, type PopoverProps } from "./Popover.tsx";
export { ProgressBar, type ProgressBarProps } from "./ProgressBar.tsx";
export { ProgressRing, type ProgressRingProps, type ProgressRingSize } from "./ProgressRing.tsx";
export {
  type PromptAttachment,
  PromptInput,
  type PromptInputProps,
  type PromptOption,
  type PromptTriggerMatch,
} from "./PromptInput.tsx";
export { RadioGroup, type RadioGroupProps, type RadioOption } from "./RadioGroup.tsx";
export { Rating, type RatingProps } from "./Rating.tsx";
export {
  Reasoning,
  type ReasoningProps,
  type ReasoningStep,
  type ReasoningStepStatus,
} from "./Reasoning.tsx";
export { ScrollArea, type ScrollAreaProps, type ScrollOrientation } from "./ScrollArea.tsx";
export { SearchField, type SearchFieldProps } from "./SearchField.tsx";
export { SectionHeader, type SectionHeaderProps } from "./SectionHeader.tsx";
export { SegmentedControl, type SegmentedControlProps } from "./SegmentedControl.tsx";
export { Select, type SelectOption, type SelectProps } from "./Select.tsx";
export { Sidebar, type SidebarItem, type SidebarProps, type SidebarSection } from "./Sidebar.tsx";
export { Skeleton, type SkeletonProps } from "./Skeleton.tsx";
export { Slider, type SliderProps } from "./Slider.tsx";
export { SortableList, type SortableListItem, type SortableListProps } from "./SortableList.tsx";
export { type SourceItem, Sources, type SourcesProps, type SourcesVariant } from "./Sources.tsx";
export {
  Sparkline,
  type SparklineProps,
  type SparklineTone,
  type SparklineVariant,
} from "./Sparkline.tsx";
export { Spinner, type SpinnerProps } from "./Spinner.tsx";
export {
  SplitButton,
  type SplitButtonItem,
  type SplitButtonProps,
  type SplitButtonSize,
  type SplitButtonVariant,
} from "./SplitButton.tsx";
export { Splitter, type SplitterPanel, type SplitterProps } from "./Splitter.tsx";
export { Spoiler, type SpoilerProps } from "./Spoiler.tsx";
export {
  Stack,
  type StackAlign,
  type StackGap,
  type StackJustify,
  type StackLayout,
  type StackProps,
} from "./Stack.tsx";
export { StatCard, type StatCardProps, type StatDeltaTone } from "./StatCard.tsx";
export {
  StatusDot,
  type StatusDotProps,
  type StatusDotSize,
  type StatusDotTone,
} from "./StatusDot.tsx";
export { Steps, type StepsProps, type StepItem, type StepsLayout } from "./Steps.tsx";
export { Switch, type SwitchProps } from "./Switch.tsx";
export {
  type SortDirection,
  Table,
  type TableCellEdit,
  type TableColumn,
  type TableFilter,
  type TableProps,
  type TableRow,
  type TableSort,
} from "./Table.tsx";
export { Tabs, type TabsProps } from "./Tabs.tsx";
export { TagInput, type TagInputProps, type TagInputSize } from "./TagInput.tsx";
export {
  type CustomTextVariant,
  defineTextVariant,
  isCustomTextVariant,
  Text,
  type TextAppearanceSpec,
  type TextColorRef,
  type TextFontFamilyRef,
  type TextFontSizeRef,
  type TextFontWeightRef,
  type TextLineHeightRef,
  type TextProps,
  type TextTone,
  type TextVariant,
  type TextVariantStyle,
} from "./Text.tsx";
export { TextField, type TextFieldProps } from "./TextField.tsx";
export { Thumbnail, type ThumbnailProps, type ThumbnailRatio } from "./Thumbnail.tsx";
export { type IsoTime, TimePicker, type TimePickerProps } from "./TimePicker.tsx";
export { Timeline, type TimelineItem, type TimelineProps, type TimelineTone } from "./Timeline.tsx";
export { Toast, type ToastProps } from "./Toast.tsx";
export { type QueuedToast, queueToast, ToastQueue, type ToastQueueProps } from "./ToastQueue.tsx";
export { ToggleGroup, type ToggleGroupOption, type ToggleGroupProps } from "./ToggleGroup.tsx";
export { ToolCall, type ToolCallProps, type ToolCallStatus } from "./ToolCall.tsx";
export { Toolbar, type ToolbarOrientation, type ToolbarProps } from "./Toolbar.tsx";
export {
  type CustomTooltipVariant,
  defineTooltipVariant,
  isCustomTooltipVariant,
  Tooltip,
  type TooltipAppearanceSpec,
  type TooltipBorderWidthRef,
  type TooltipColorRef,
  type TooltipProps,
  type TooltipRadiusRef,
  type TooltipShadowRef,
  type TooltipVariant,
  type TooltipVariantStyle,
} from "./Tooltip.tsx";
export { Tour, type TourProps, type TourStep } from "./Tour.tsx";
export {
  Tracker,
  type TrackerProps,
  type TrackerSegment,
  type TrackerSize,
  type TrackerTone,
} from "./Tracker.tsx";
export { TreeView, type TreeNode, type TreeViewProps } from "./TreeView.tsx";
export type { IconGlyph, IconName, IconSize } from "@acme/ui-core";
// keep-sorted end
