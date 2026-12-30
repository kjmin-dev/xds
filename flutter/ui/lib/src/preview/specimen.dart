import '../../acme_ui.dart';

// keep-sorted start
import 'specimens/accordion.dart';
import 'specimens/agent_approval.dart';
import 'specimens/alert_dialog.dart';
import 'specimens/app_shell.dart';
import 'specimens/aspect_ratio.dart';
import 'specimens/avatar.dart';
import 'specimens/avatar_stack.dart';
import 'specimens/badge.dart';
import 'specimens/banner.dart';
import 'specimens/bar_list.dart';
import 'specimens/bottom_sheet.dart';
import 'specimens/breadcrumb.dart';
import 'specimens/button.dart';
import 'specimens/button_group.dart';
import 'specimens/calendar.dart';
import 'specimens/card.dart';
import 'specimens/carousel.dart';
import 'specimens/chart.dart';
import 'specimens/checkbox.dart';
import 'specimens/checkbox_group.dart';
import 'specimens/chip.dart';
import 'specimens/chip_bar.dart';
import 'specimens/code_block.dart';
import 'specimens/collapsible.dart';
import 'specimens/color_picker.dart';
import 'specimens/combobox.dart';
import 'specimens/conversation.dart';
import 'specimens/copy_button.dart';
import 'specimens/count_badge.dart';
import 'specimens/date_picker.dart';
import 'specimens/date_range_picker.dart';
import 'specimens/date_time_picker.dart';
import 'specimens/description_list.dart';
import 'specimens/dialog.dart';
import 'specimens/diff_view.dart';
import 'specimens/divider.dart';
import 'specimens/empty_state.dart';
import 'specimens/fab.dart';
import 'specimens/fieldset.dart';
import 'specimens/file_upload.dart';
import 'specimens/form_field.dart';
import 'specimens/form_wizard.dart';
import 'specimens/icon.dart';
import 'specimens/icon_button.dart';
import 'specimens/input_group.dart';
import 'specimens/lightbox.dart';
import 'specimens/link.dart';
import 'specimens/list_row.dart';
import 'specimens/media_card.dart';
import 'specimens/menu.dart';
import 'specimens/message.dart';
import 'specimens/meter.dart';
import 'specimens/native_select.dart';
import 'specimens/navigation_rail.dart';
import 'specimens/number_field.dart';
import 'specimens/pagination.dart';
import 'specimens/pin_input.dart';
import 'specimens/popover.dart';
import 'specimens/progress_bar.dart';
import 'specimens/progress_ring.dart';
import 'specimens/prompt_input.dart';
import 'specimens/pull_to_refresh.dart';
import 'specimens/radio_group.dart';
import 'specimens/rating.dart';
import 'specimens/reasoning.dart';
import 'specimens/search_field.dart';
import 'specimens/section_header.dart';
import 'specimens/segmented_control.dart';
import 'specimens/select.dart';
import 'specimens/sidebar.dart';
import 'specimens/skeleton.dart';
import 'specimens/slider.dart';
import 'specimens/sortable_list.dart';
import 'specimens/sources.dart';
import 'specimens/sparkline.dart';
import 'specimens/spinner.dart';
import 'specimens/split_button.dart';
import 'specimens/spoiler.dart';
import 'specimens/stack.dart';
import 'specimens/stat_card.dart';
import 'specimens/status_dot.dart';
import 'specimens/steps.dart';
import 'specimens/swipeable_row.dart';
import 'specimens/switch.dart';
import 'specimens/tab_bar.dart';
import 'specimens/table.dart';
import 'specimens/tabs.dart';
import 'specimens/tag_input.dart';
import 'specimens/text.dart';
import 'specimens/text_field.dart';
import 'specimens/thumbnail.dart';
import 'specimens/time_picker.dart';
import 'specimens/timeline.dart';
import 'specimens/toast.dart';
import 'specimens/toast_queue.dart';
import 'specimens/toggle_group.dart';
import 'specimens/tool_call.dart';
import 'specimens/top_bar.dart';
import 'specimens/tour.dart';
import 'specimens/tracker.dart';
import 'specimens/wheel_picker.dart';

// keep-sorted end

/// One contract component in its available sizes, variants and states.
///
/// Each component's specimen is a file of its own in `specimens/`, holding its fixtures and the
/// state it keeps, so that adding a component touches that file and one line of each sorted list
/// here rather than the same lines as every other change that adds one.
class ComponentSpecimen extends StatelessWidget {
  const ComponentSpecimen(this.name, {super.key, this.initiallyOpen = false});
  final String name;
  final bool initiallyOpen;

  @override
  Widget build(BuildContext context) => switch (name) {
    // keep-sorted start
    'Accordion' => const AccordionSpecimen(),
    'AgentApproval' => const AgentApprovalSpecimen(),
    'AlertDialog' => AlertDialogSpecimen(initiallyOpen: initiallyOpen),
    'AppShell' => AppShellSpecimen(initiallyOpen: initiallyOpen),
    'AspectRatio' => const AspectRatioSpecimen(),
    'Avatar' => const AvatarSpecimen(),
    'AvatarStack' => const AvatarStackSpecimen(),
    'Badge' => const BadgeSpecimen(),
    'Banner' => const BannerSpecimen(),
    'BarList' => const BarListSpecimen(),
    'BottomSheet' => BottomSheetSpecimen(initiallyOpen: initiallyOpen),
    'Breadcrumb' => const BreadcrumbSpecimen(),
    'Button' => const ButtonSpecimen(),
    'ButtonGroup' => const ButtonGroupSpecimen(),
    'Calendar' => const CalendarSpecimen(),
    'Card' => const CardSpecimen(),
    'Carousel' => const CarouselSpecimen(),
    'Chart' => const ChartSpecimen(),
    'Checkbox' => const CheckboxSpecimen(),
    'CheckboxGroup' => const CheckboxGroupSpecimen(),
    'Chip' => const ChipSpecimen(),
    'ChipBar' => const ChipBarSpecimen(),
    'CodeBlock' => const CodeBlockSpecimen(),
    'Collapsible' => const CollapsibleSpecimen(),
    'ColorPicker' => const ColorPickerSpecimen(),
    'Combobox' => const ComboboxSpecimen(),
    'Conversation' => const ConversationSpecimen(),
    'CopyButton' => const CopyButtonSpecimen(),
    'CountBadge' => const CountBadgeSpecimen(),
    'DatePicker' => DatePickerSpecimen(initiallyOpen: initiallyOpen),
    'DateRangePicker' => DateRangePickerSpecimen(initiallyOpen: initiallyOpen),
    'DateTimePicker' => const DateTimePickerSpecimen(),
    'DescriptionList' => const DescriptionListSpecimen(),
    'Dialog' => DialogSpecimen(initiallyOpen: initiallyOpen),
    'DiffView' => const DiffViewSpecimen(),
    'Divider' => const DividerSpecimen(),
    'EmptyState' => const EmptyStateSpecimen(),
    'Fab' => const FabSpecimen(),
    'Fieldset' => const FieldsetSpecimen(),
    'FileUpload' => const FileUploadSpecimen(),
    'FormField' => const FormFieldSpecimen(),
    'FormWizard' => const FormWizardSpecimen(),
    'Icon' => const IconSpecimen(),
    'IconButton' => const IconButtonSpecimen(),
    'InputGroup' => const InputGroupSpecimen(),
    'Lightbox' => LightboxSpecimen(initiallyOpen: initiallyOpen),
    'Link' => const LinkSpecimen(),
    'ListRow' => const ListRowSpecimen(),
    'MediaCard' => const MediaCardSpecimen(),
    'Menu' => MenuSpecimen(initiallyOpen: initiallyOpen),
    'Message' => const MessageSpecimen(),
    'Meter' => const MeterSpecimen(),
    'NativeSelect' => const NativeSelectSpecimen(),
    'NavigationRail' => const NavigationRailSpecimen(),
    'NumberField' => const NumberFieldSpecimen(),
    'Pagination' => const PaginationSpecimen(),
    'PinInput' => const PinInputSpecimen(),
    'Popover' => PopoverSpecimen(initiallyOpen: initiallyOpen),
    'ProgressBar' => const ProgressBarSpecimen(),
    'ProgressRing' => const ProgressRingSpecimen(),
    'PromptInput' => const PromptInputSpecimen(),
    'PullToRefresh' => const PullToRefreshSpecimen(),
    'RadioGroup' => const RadioGroupSpecimen(),
    'Rating' => const RatingSpecimen(),
    'Reasoning' => const ReasoningSpecimen(),
    'SearchField' => const SearchFieldSpecimen(),
    'SectionHeader' => const SectionHeaderSpecimen(),
    'SegmentedControl' => const SegmentedControlSpecimen(),
    'Select' => SelectSpecimen(initiallyOpen: initiallyOpen),
    'Sidebar' => const SidebarSpecimen(),
    'Skeleton' => const SkeletonSpecimen(),
    'Slider' => const SliderSpecimen(),
    'SortableList' => const SortableListSpecimen(),
    'Sources' => const SourcesSpecimen(),
    'Sparkline' => const SparklineSpecimen(),
    'Spinner' => const SpinnerSpecimen(),
    'SplitButton' => const SplitButtonSpecimen(),
    'Spoiler' => const SpoilerSpecimen(),
    'Stack' => const StackSpecimen(),
    'StatCard' => const StatCardSpecimen(),
    'StatusDot' => const StatusDotSpecimen(),
    'Steps' => const StepsSpecimen(),
    'SwipeableRow' => const SwipeableRowSpecimen(),
    'Switch' => const SwitchSpecimen(),
    'TabBar' => const TabBarSpecimen(),
    'Table' => const TableSpecimen(),
    'Tabs' => const TabsSpecimen(),
    'TagInput' => const TagInputSpecimen(),
    'Text' => const TextSpecimen(),
    'TextField' => const TextFieldSpecimen(),
    'Thumbnail' => const ThumbnailSpecimen(),
    'TimePicker' => const TimePickerSpecimen(),
    'Timeline' => const TimelineSpecimen(),
    'Toast' => ToastSpecimen(initiallyOpen: initiallyOpen),
    'ToastQueue' => const ToastQueueSpecimen(),
    'ToggleGroup' => const ToggleGroupSpecimen(),
    'ToolCall' => const ToolCallSpecimen(),
    'TopBar' => const TopBarSpecimen(),
    'Tour' => TourSpecimen(initiallyOpen: initiallyOpen),
    'Tracker' => const TrackerSpecimen(),
    'WheelPicker' => const WheelPickerSpecimen(),
    // keep-sorted end
    _ => throw ArgumentError.value(name, 'name', 'Unknown component'),
  };
}
