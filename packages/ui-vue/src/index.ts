// Acme's web components for Vue. Apps import from here and from nowhere else, so the parts
// underneath (Zag.js for behavior, @acme/ui-core for the classes and the stylesheet) can change
// without touching a screen.
//
// The React components are in @acme/ui, the Solid ones in @acme/ui-solid, the Svelte ones in
// @acme/ui-svelte, the React Native ones in @acme/ui-native, the GPUI ones in the acme-ui crate and
// the Compose ones under kotlin/ui. All of them take the same variants, sizes and tones, and draw
// them from the same design tokens. Where the React components take an element, these take a slot
// of the same name (`children` is the default slot), and where they take `onChange` with `value`,
// `checked` or `expanded`, these take `v-model` of that name: `v-model:checked`.
//
// Every component puts the `class` and `style` it is given on its root element, beside its root
// part (`acme-icon-button`); an overlay puts them on its surface, the menu, the tooltip or the
// dialog. A `Defaults` around components gives them the variants, sizes and tones they are not
// given.

// keep-sorted start block=yes by_regex=['from "([^"]+)"']
export { default as Accordion, type AccordionItem, type AccordionProps } from "./Accordion.vue";
export {
  default as AgentApproval,
  type AgentApprovalProps,
  type AgentApprovalStatus,
  type AgentApprovalTone,
} from "./AgentApproval.vue";
export {
  default as AlertDialog,
  type AlertDialogProps,
  type AlertDialogTone,
} from "./AlertDialog.vue";
export { default as AppShell, type AppShellProps, type AppShellSizeClass } from "./AppShell.vue";
export {
  default as AspectRatio,
  type AspectRatioProps,
  type AspectRatioValue,
} from "./AspectRatio.vue";
export { default as Avatar, type AvatarProps, type AvatarSize } from "./Avatar.vue";
export { default as AvatarStack, type AvatarStackProps } from "./AvatarStack.vue";
export {
  default as Badge,
  type BadgeProps,
  type BadgeTone,
  type BadgeToneStyle,
  type CustomBadgeTone,
} from "./Badge.vue";
export {
  default as Banner,
  type BannerProps,
  type BannerTone,
  type BannerToneStyle,
  type CustomBannerTone,
} from "./Banner.vue";
export {
  default as BarList,
  type BarListItem,
  type BarListProps,
  type BarListRow,
  type BarListSize,
  type BarListTone,
} from "./BarList.vue";
export { type BreadcrumbItem, type BreadcrumbProps, default as Breadcrumb } from "./Breadcrumb.vue";
export { default as Button, type ButtonProps } from "./Button.vue";
export {
  default as ButtonGroup,
  type ButtonGroupOrientation,
  type ButtonGroupProps,
} from "./ButtonGroup.vue";
export { default as Calendar, type CalendarProps } from "./Calendar.vue";
export { default as Card, type CardProps } from "./Card.vue";
export { default as Carousel, type CarouselProps } from "./Carousel.vue";
export {
  default as Chart,
  type ChartColorIndex,
  type ChartProps,
  type ChartSeries,
  type ChartVariant,
} from "./Chart.vue";
export { default as Checkbox, type CheckboxProps } from "./Checkbox.vue";
export {
  default as CheckboxGroup,
  type CheckboxGroupProps,
  type CheckboxOption,
} from "./CheckboxGroup.vue";
export { default as Chip, type ChipProps } from "./Chip.vue";
export { default as ChipBar, type ChipBarProps } from "./ChipBar.vue";
export { default as CodeBlock, type CodeBlockProps } from "./CodeBlock.vue";
export { default as Collapsible, type CollapsibleProps } from "./Collapsible.vue";
export { default as ColorPicker, type ColorPickerProps } from "./ColorPicker.vue";
export { default as Combobox, type ComboboxProps } from "./Combobox.vue";
export {
  default as CommandPalette,
  type CommandPaletteItem,
  type CommandPaletteProps,
} from "./CommandPalette.vue";
export { default as Conversation, type ConversationProps } from "./Conversation.vue";
export {
  default as CopyButton,
  type CopyButtonProps,
  type CopyButtonSize,
  type CopyButtonVariant,
} from "./CopyButton.vue";
export { default as CountBadge, type CountBadgeProps } from "./CountBadge.vue";
export { default as DatePicker, type DatePickerProps, type IsoDate } from "./DatePicker.vue";
export {
  type DateRange,
  default as DateRangePicker,
  type DateRangePickerProps,
} from "./DateRangePicker.vue";
export {
  default as DateTimePicker,
  type DateTimePickerProps,
  type DateTimePickerSize,
} from "./DateTimePicker.vue";
export { default as Defaults, type DefaultsProps } from "./Defaults.vue";
export {
  type DescriptionItem,
  default as DescriptionList,
  type DescriptionListLayout,
  type DescriptionListProps,
} from "./DescriptionList.vue";
export { default as Dialog, type DialogProps } from "./Dialog.vue";
export {
  type DiffLine,
  type DiffLineType,
  type DiffSplitRow,
  default as DiffView,
  type DiffViewLayout,
  type DiffViewProps,
} from "./DiffView.vue";
export { default as Divider, type DividerProps } from "./Divider.vue";
export { default as Drawer, type DrawerProps } from "./Drawer.vue";
export { default as EmptyState, type EmptyStateProps } from "./EmptyState.vue";
export { default as Fieldset, type FieldsetProps } from "./Fieldset.vue";
export { default as FileUpload, type FileUploadProps, type UploadFile } from "./FileUpload.vue";
export { default as FormField, type FormFieldProps } from "./FormField.vue";
export { default as FormWizard, type FormWizardProps, type FormWizardStep } from "./FormWizard.vue";
export { default as HoverCard, type HoverCardProps } from "./HoverCard.vue";
export { default as Icon, type IconProps } from "./Icon.vue";
export { default as IconButton, type IconButtonProps } from "./IconButton.vue";
export { default as InputGroup, type InputGroupProps } from "./InputGroup.vue";
export { default as Kbd, type KbdProps } from "./Kbd.vue";
export { default as Labels, type LabelsProps } from "./Labels.vue";
export { default as Lightbox, type LightboxItem, type LightboxProps } from "./Lightbox.vue";
export { default as Link, type LinkProps } from "./Link.vue";
export { default as ListRow, type ListRowProps } from "./ListRow.vue";
export { default as MediaCard, type MediaCardProps } from "./MediaCard.vue";
export { default as Menu, type MenuItem, type MenuProps } from "./Menu.vue";
export {
  default as Menubar,
  type MenubarItem,
  type MenubarMenu,
  type MenubarProps,
} from "./Menubar.vue";
export {
  default as Message,
  type MessageFeedback,
  type MessageProps,
  type MessageRole,
} from "./Message.vue";
export { default as Meter, type MeterProps, type MeterTone } from "./Meter.vue";
export {
  default as NativeSelect,
  type NativeSelectOption,
  type NativeSelectProps,
  type NativeSelectSize,
} from "./NativeSelect.vue";
export { default as NumberField, type NumberFieldProps } from "./NumberField.vue";
export { default as OverlayContainer, type OverlayContainerProps } from "./OverlayContainer.vue";
export { default as Pagination, type PaginationProps } from "./Pagination.vue";
export { default as PinInput, type PinInputProps } from "./PinInput.vue";
export { default as Popover, type PopoverProps } from "./Popover.vue";
export { default as ProgressBar, type ProgressBarProps } from "./ProgressBar.vue";
export {
  default as ProgressRing,
  type ProgressRingProps,
  type ProgressRingSize,
} from "./ProgressRing.vue";
export {
  type PromptAttachment,
  default as PromptInput,
  type PromptInputProps,
  type PromptOption,
  type PromptTriggerMatch,
} from "./PromptInput.vue";
export { default as RadioGroup, type RadioGroupProps, type RadioOption } from "./RadioGroup.vue";
export { default as Rating, type RatingProps } from "./Rating.vue";
export {
  default as Reasoning,
  type ReasoningProps,
  type ReasoningStep,
  type ReasoningStepStatus,
} from "./Reasoning.vue";
export {
  default as ScrollArea,
  type ScrollAreaProps,
  type ScrollOrientation,
} from "./ScrollArea.vue";
export { default as SearchField, type SearchFieldProps } from "./SearchField.vue";
export { default as SectionHeader, type SectionHeaderProps } from "./SectionHeader.vue";
export { default as SegmentedControl, type SegmentedControlProps } from "./SegmentedControl.vue";
export { default as Select, type SelectOption, type SelectProps } from "./Select.vue";
export {
  default as Sidebar,
  type SidebarItem,
  type SidebarProps,
  type SidebarSection,
} from "./Sidebar.vue";
export { default as Skeleton, type SkeletonProps } from "./Skeleton.vue";
export { default as Slider, type SliderProps } from "./Slider.vue";
export {
  default as SortableList,
  type SortableListItem,
  type SortableListProps,
} from "./SortableList.vue";
export {
  type SourceItem,
  default as Sources,
  type SourcesProps,
  type SourcesVariant,
} from "./Sources.vue";
export {
  default as Sparkline,
  type SparklineProps,
  type SparklineTone,
  type SparklineVariant,
} from "./Sparkline.vue";
export { default as Spinner, type SpinnerProps } from "./Spinner.vue";
export {
  default as SplitButton,
  type SplitButtonItem,
  type SplitButtonProps,
  type SplitButtonSize,
  type SplitButtonVariant,
} from "./SplitButton.vue";
export { default as Splitter, type SplitterPanel, type SplitterProps } from "./Splitter.vue";
export { default as Spoiler, type SpoilerProps } from "./Spoiler.vue";
export {
  default as Stack,
  type StackAlign,
  type StackGap,
  type StackJustify,
  type StackLayout,
  type StackProps,
} from "./Stack.vue";
export { default as StatCard, type StatCardProps, type StatDeltaTone } from "./StatCard.vue";
export {
  default as StatusDot,
  type StatusDotProps,
  type StatusDotSize,
  type StatusDotTone,
} from "./StatusDot.vue";
export { default as Steps, type StepsProps, type StepItem, type StepsLayout } from "./Steps.vue";
export { default as Switch, type SwitchProps } from "./Switch.vue";
export {
  type SortDirection,
  default as Table,
  type TableCellEdit,
  type TableColumn,
  type TableFilter,
  type TableProps,
  type TableRow,
  type TableSort,
} from "./Table.vue";
export { default as Tabs, type TabsProps } from "./Tabs.vue";
export { default as TagInput, type TagInputProps, type TagInputSize } from "./TagInput.vue";
export { default as Text, type TextProps } from "./Text.vue";
export { default as TextField, type TextFieldProps } from "./TextField.vue";
export { default as Thumbnail, type ThumbnailProps, type ThumbnailRatio } from "./Thumbnail.vue";
export { type IsoTime, default as TimePicker, type TimePickerProps } from "./TimePicker.vue";
export {
  default as Timeline,
  type TimelineItem,
  type TimelineProps,
  type TimelineTone,
} from "./Timeline.vue";
export { default as Toast, type ToastProps } from "./Toast.vue";
export { default as ToastQueue, type ToastQueueProps } from "./ToastQueue.vue";
export {
  default as ToggleGroup,
  type ToggleGroupOption,
  type ToggleGroupProps,
} from "./ToggleGroup.vue";
export { default as ToolCall, type ToolCallProps, type ToolCallStatus } from "./ToolCall.vue";
export { default as Toolbar, type ToolbarOrientation, type ToolbarProps } from "./Toolbar.vue";
export { default as Tooltip, type TooltipProps } from "./Tooltip.vue";
export { default as Tour, type TourProps, type TourStep } from "./Tour.vue";
export {
  default as Tracker,
  type TrackerProps,
  type TrackerSegment,
  type TrackerSize,
  type TrackerTone,
} from "./Tracker.vue";
export { default as TreeView, type TreeNode, type TreeViewProps } from "./TreeView.vue";
export type { ComponentDefaults } from "@acme/ui-core";
export type { IconGlyph, IconName, IconSize } from "@acme/ui-core";
export { type QueuedToast, queueToast } from "@acme/ui-core";
export {
  type BadgeAppearanceSpec,
  type BadgeBorderWidthRef,
  type BadgeColorRef,
  type BannerAppearanceSpec,
  type BannerBorderWidthRef,
  type BannerColorRef,
  type ComponentLabels,
  defineBadgeTone,
  defineBannerTone,
  defineTextVariant,
  directionForLocale,
  isCustomBadgeTone,
  isCustomBannerTone,
  isCustomCardVariant,
  isCustomChipVariant,
  isCustomTextVariant,
  isCustomTooltipVariant,
  type CardAppearanceSpec,
  type CardBorderWidthRef,
  type CardColorRef,
  type CardRadiusRef,
  type CardShadowRef,
  type CardStateSpec,
  type CardVariant,
  type CardVariantStyle,
  type ChipAppearanceSpec,
  type ChipBorderWidthRef,
  type ChipColorRef,
  type ChipDisabledStateSpec,
  type ChipRadiusRef,
  type ChipSelectedStateSpec,
  type ChipStateSpec,
  type ChipVariant,
  type ChipVariantStyle,
  type CustomCardVariant,
  type CustomChipVariant,
  type CustomTextVariant,
  type CustomTooltipVariant,
  defineCardVariant,
  defineChipVariant,
  defineTooltipVariant,
  type TextAppearanceSpec,
  type TextColorRef,
  type TooltipAppearanceSpec,
  type TooltipBorderWidthRef,
  type TooltipColorRef,
  type TooltipRadiusRef,
  type TooltipShadowRef,
  type TooltipVariant,
  type TooltipVariantStyle,
  type TextFontFamilyRef,
  type TextFontSizeRef,
  type TextFontWeightRef,
  type TextLineHeightRef,
  type TextTone,
  type TextVariant,
  type TextVariantStyle,
  LABEL_LOCALES,
  type LabelLocale,
  LABELS_BY_LOCALE,
  LOCALE_DIRECTION,
  type LocaleDirection,
  labelsForLocale,
  resolveLabelLocale,
} from "@acme/ui-core";
export {
  type ButtonAppearanceSpec,
  type ButtonBorderWidthRef,
  type ButtonColorRef,
  type ButtonDisabledStateSpec,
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
} from "@acme/ui-core";
// keep-sorted end
