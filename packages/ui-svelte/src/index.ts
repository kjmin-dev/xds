// Acme's web components for Svelte. Apps import from here and from nowhere else, so the parts
// underneath (Zag.js for behavior, @acme/ui-core for the classes and the stylesheet) can change
// without touching a screen.
//
// The React components are in @acme/ui, the Solid ones in @acme/ui-solid, the Vue ones in
// @acme/ui-vue, the React Native ones in @acme/ui-native, the GPUI ones in the acme-ui crate and
// the Compose ones under kotlin/ui. All of them take the same variants, sizes and tones, and draw
// them from the same design tokens.

// keep-sorted start block=yes by_regex=['from "([^"]+)"']
export { default as Accordion, type AccordionItem, type AccordionProps } from "./Accordion.svelte";
export {
  default as AgentApproval,
  type AgentApprovalProps,
  type AgentApprovalStatus,
  type AgentApprovalTone,
} from "./AgentApproval.svelte";
export {
  default as AlertDialog,
  type AlertDialogProps,
  type AlertDialogTone,
} from "./AlertDialog.svelte";
export { default as AppShell, type AppShellProps, type AppShellSizeClass } from "./AppShell.svelte";
export {
  default as AspectRatio,
  type AspectRatioProps,
  type AspectRatioValue,
} from "./AspectRatio.svelte";
export { default as Avatar, type AvatarProps, type AvatarSize } from "./Avatar.svelte";
export { default as AvatarStack, type AvatarStackProps } from "./AvatarStack.svelte";
export {
  default as Badge,
  type BadgeAppearanceSpec,
  type BadgeBorderWidthRef,
  type BadgeColorRef,
  type BadgeProps,
  type BadgeTone,
  type BadgeToneStyle,
  type CustomBadgeTone,
  defineBadgeTone,
  isCustomBadgeTone,
} from "./Badge.svelte";
export {
  default as Banner,
  type BannerAppearanceSpec,
  type BannerBorderWidthRef,
  type BannerColorRef,
  type BannerProps,
  type BannerTone,
  type BannerToneStyle,
  type CustomBannerTone,
  defineBannerTone,
  isCustomBannerTone,
} from "./Banner.svelte";
export {
  default as BarList,
  type BarListItem,
  type BarListProps,
  type BarListRow,
  type BarListSize,
  type BarListTone,
} from "./BarList.svelte";
export {
  type BreadcrumbItem,
  type BreadcrumbProps,
  default as Breadcrumb,
} from "./Breadcrumb.svelte";
export {
  default as Button,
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
} from "./Button.svelte";
export {
  default as ButtonGroup,
  type ButtonGroupOrientation,
  type ButtonGroupProps,
} from "./ButtonGroup.svelte";
export { default as Calendar, type CalendarProps } from "./Calendar.svelte";
export {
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
  default as Card,
  defineCardVariant,
  isCustomCardVariant,
} from "./Card.svelte";
export { default as Carousel, type CarouselProps } from "./Carousel.svelte";
export {
  default as Chart,
  type ChartColorIndex,
  type ChartProps,
  type ChartSeries,
  type ChartVariant,
} from "./Chart.svelte";
export { default as Checkbox, type CheckboxProps } from "./Checkbox.svelte";
export {
  default as CheckboxGroup,
  type CheckboxGroupProps,
  type CheckboxOption,
} from "./CheckboxGroup.svelte";
export {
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
  default as Chip,
  defineChipVariant,
  isCustomChipVariant,
} from "./Chip.svelte";
export { default as ChipBar, type ChipBarProps } from "./ChipBar.svelte";
export { default as CodeBlock, type CodeBlockProps } from "./CodeBlock.svelte";
export { default as Collapsible, type CollapsibleProps } from "./Collapsible.svelte";
export { default as ColorPicker, type ColorPickerProps } from "./ColorPicker.svelte";
export { default as Combobox, type ComboboxProps } from "./Combobox.svelte";
export {
  default as CommandPalette,
  type CommandPaletteItem,
  type CommandPaletteProps,
} from "./CommandPalette.svelte";
export { default as Conversation, type ConversationProps } from "./Conversation.svelte";
export {
  default as CopyButton,
  type CopyButtonProps,
  type CopyButtonSize,
  type CopyButtonVariant,
} from "./CopyButton.svelte";
export { default as CountBadge, type CountBadgeProps } from "./CountBadge.svelte";
export { default as DatePicker, type DatePickerProps, type IsoDate } from "./DatePicker.svelte";
export {
  type DateRange,
  default as DateRangePicker,
  type DateRangePickerProps,
} from "./DateRangePicker.svelte";
export {
  default as DateTimePicker,
  type DateTimePickerProps,
  type DateTimePickerSize,
} from "./DateTimePicker.svelte";
export { type ComponentDefaults, default as Defaults, type DefaultsProps } from "./Defaults.svelte";
export {
  type DescriptionItem,
  default as DescriptionList,
  type DescriptionListLayout,
  type DescriptionListProps,
} from "./DescriptionList.svelte";
export { default as Dialog, type DialogProps } from "./Dialog.svelte";
export {
  type DiffLine,
  type DiffLineType,
  type DiffSplitRow,
  default as DiffView,
  type DiffViewLayout,
  type DiffViewProps,
} from "./DiffView.svelte";
export { default as Divider, type DividerProps } from "./Divider.svelte";
export { default as Drawer, type DrawerProps } from "./Drawer.svelte";
export { default as EmptyState, type EmptyStateProps } from "./EmptyState.svelte";
export { default as Fieldset, type FieldsetProps } from "./Fieldset.svelte";
export { default as FileUpload, type FileUploadProps, type UploadFile } from "./FileUpload.svelte";
export { default as FormField, type FormFieldProps } from "./FormField.svelte";
export {
  default as FormWizard,
  type FormWizardProps,
  type FormWizardStep,
} from "./FormWizard.svelte";
export { default as HoverCard, type HoverCardProps } from "./HoverCard.svelte";
export { default as Icon, type IconProps } from "./Icon.svelte";
export { default as IconButton, type IconButtonProps } from "./IconButton.svelte";
export { default as InputGroup, type InputGroupProps } from "./InputGroup.svelte";
export { default as Kbd, type KbdProps } from "./Kbd.svelte";
export {
  type ComponentLabels,
  default as Labels,
  directionForLocale,
  LABEL_LOCALES,
  type LabelLocale,
  LABELS_BY_LOCALE,
  type LabelsProps,
  LOCALE_DIRECTION,
  type LocaleDirection,
  labelsForLocale,
  resolveLabelLocale,
} from "./Labels.svelte";
export { default as Lightbox, type LightboxItem, type LightboxProps } from "./Lightbox.svelte";
export { default as Link, type LinkProps } from "./Link.svelte";
export { default as ListRow, type ListRowProps } from "./ListRow.svelte";
export { default as MediaCard, type MediaCardProps } from "./MediaCard.svelte";
export { default as Menu, type MenuItem, type MenuProps } from "./Menu.svelte";
export {
  default as Menubar,
  type MenubarItem,
  type MenubarMenu,
  type MenubarProps,
} from "./Menubar.svelte";
export {
  default as Message,
  type MessageFeedback,
  type MessageProps,
  type MessageRole,
} from "./Message.svelte";
export { default as Meter, type MeterProps, type MeterTone } from "./Meter.svelte";
export {
  default as NativeSelect,
  type NativeSelectOption,
  type NativeSelectProps,
  type NativeSelectSize,
} from "./NativeSelect.svelte";
export { default as NumberField, type NumberFieldProps } from "./NumberField.svelte";
export {
  default as OverlayContainer,
  type OverlayContainerProps,
  type OverlayContainerTarget,
} from "./OverlayContainer.svelte";
export { default as Pagination, type PaginationProps } from "./Pagination.svelte";
export { default as PinInput, type PinInputProps } from "./PinInput.svelte";
export { default as Popover, type PopoverProps } from "./Popover.svelte";
export { default as ProgressBar, type ProgressBarProps } from "./ProgressBar.svelte";
export {
  default as ProgressRing,
  type ProgressRingProps,
  type ProgressRingSize,
} from "./ProgressRing.svelte";
export {
  type PromptAttachment,
  default as PromptInput,
  type PromptInputProps,
  type PromptOption,
  type PromptTriggerMatch,
} from "./PromptInput.svelte";
export { default as RadioGroup, type RadioGroupProps, type RadioOption } from "./RadioGroup.svelte";
export { default as Rating, type RatingProps } from "./Rating.svelte";
export {
  default as Reasoning,
  type ReasoningProps,
  type ReasoningStep,
  type ReasoningStepStatus,
} from "./Reasoning.svelte";
export {
  default as ScrollArea,
  type ScrollAreaProps,
  type ScrollOrientation,
} from "./ScrollArea.svelte";
export { default as SearchField, type SearchFieldProps } from "./SearchField.svelte";
export { default as SectionHeader, type SectionHeaderProps } from "./SectionHeader.svelte";
export { default as SegmentedControl, type SegmentedControlProps } from "./SegmentedControl.svelte";
export { default as Select, type SelectOption, type SelectProps } from "./Select.svelte";
export {
  default as Sidebar,
  type SidebarItem,
  type SidebarProps,
  type SidebarSection,
} from "./Sidebar.svelte";
export { default as Skeleton, type SkeletonProps } from "./Skeleton.svelte";
export { default as Slider, type SliderProps } from "./Slider.svelte";
export {
  default as SortableList,
  type SortableListItem,
  type SortableListProps,
} from "./SortableList.svelte";
export {
  type SourceItem,
  default as Sources,
  type SourcesProps,
  type SourcesVariant,
} from "./Sources.svelte";
export {
  default as Sparkline,
  type SparklineProps,
  type SparklineTone,
  type SparklineVariant,
} from "./Sparkline.svelte";
export { default as Spinner, type SpinnerProps } from "./Spinner.svelte";
export {
  default as SplitButton,
  type SplitButtonItem,
  type SplitButtonProps,
  type SplitButtonSize,
  type SplitButtonVariant,
} from "./SplitButton.svelte";
export { default as Splitter, type SplitterPanel, type SplitterProps } from "./Splitter.svelte";
export { default as Spoiler, type SpoilerProps } from "./Spoiler.svelte";
export {
  default as Stack,
  type StackAlign,
  type StackGap,
  type StackJustify,
  type StackLayout,
  type StackProps,
} from "./Stack.svelte";
export { default as StatCard, type StatCardProps, type StatDeltaTone } from "./StatCard.svelte";
export {
  default as StatusDot,
  type StatusDotProps,
  type StatusDotSize,
  type StatusDotTone,
} from "./StatusDot.svelte";
export { default as Steps, type StepsProps, type StepItem, type StepsLayout } from "./Steps.svelte";
export { default as Switch, type SwitchProps } from "./Switch.svelte";
export {
  type SortDirection,
  default as Table,
  type TableCellEdit,
  type TableColumn,
  type TableFilter,
  type TableProps,
  type TableRow,
  type TableSort,
} from "./Table.svelte";
export { default as Tabs, type TabsProps } from "./Tabs.svelte";
export { default as TagInput, type TagInputProps, type TagInputSize } from "./TagInput.svelte";
export {
  type CustomTextVariant,
  default as Text,
  defineTextVariant,
  isCustomTextVariant,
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
} from "./Text.svelte";
export { default as TextField, type TextFieldProps } from "./TextField.svelte";
export { default as Thumbnail, type ThumbnailProps, type ThumbnailRatio } from "./Thumbnail.svelte";
export { type IsoTime, default as TimePicker, type TimePickerProps } from "./TimePicker.svelte";
export {
  default as Timeline,
  type TimelineItem,
  type TimelineProps,
  type TimelineTone,
} from "./Timeline.svelte";
export { default as Toast, type ToastProps } from "./Toast.svelte";
export { default as ToastQueue, type ToastQueueProps } from "./ToastQueue.svelte";
export {
  default as ToggleGroup,
  type ToggleGroupOption,
  type ToggleGroupProps,
} from "./ToggleGroup.svelte";
export { default as ToolCall, type ToolCallProps, type ToolCallStatus } from "./ToolCall.svelte";
export { default as Toolbar, type ToolbarOrientation, type ToolbarProps } from "./Toolbar.svelte";
export {
  type CustomTooltipVariant,
  default as Tooltip,
  defineTooltipVariant,
  isCustomTooltipVariant,
  type TooltipAppearanceSpec,
  type TooltipBorderWidthRef,
  type TooltipColorRef,
  type TooltipProps,
  type TooltipRadiusRef,
  type TooltipShadowRef,
  type TooltipVariant,
  type TooltipVariantStyle,
} from "./Tooltip.svelte";
export { default as Tour, type TourProps, type TourStep } from "./Tour.svelte";
export {
  default as Tracker,
  type TrackerProps,
  type TrackerSegment,
  type TrackerSize,
  type TrackerTone,
} from "./Tracker.svelte";
export { default as TreeView, type TreeNode, type TreeViewProps } from "./TreeView.svelte";
export type { RootProps } from "./root.ts";
export type { IconGlyph, IconName, IconSize } from "@acme/ui-core";
export { type QueuedToast, queueToast } from "@acme/ui-core";
// keep-sorted end
