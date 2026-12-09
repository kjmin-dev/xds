import '../../acme_ui.dart';

// keep-sorted start
import 'specimens/accordion.dart';
import 'specimens/alert_dialog.dart';
import 'specimens/avatar.dart';
import 'specimens/avatar_stack.dart';
import 'specimens/badge.dart';
import 'specimens/banner.dart';
import 'specimens/bottom_sheet.dart';
import 'specimens/breadcrumb.dart';
import 'specimens/button.dart';
import 'specimens/card.dart';
import 'specimens/carousel.dart';
import 'specimens/checkbox.dart';
import 'specimens/checkbox_group.dart';
import 'specimens/chip.dart';
import 'specimens/chip_bar.dart';
import 'specimens/code_block.dart';
import 'specimens/collapsible.dart';
import 'specimens/color_picker.dart';
import 'specimens/combobox.dart';
import 'specimens/copy_button.dart';
import 'specimens/count_badge.dart';
import 'specimens/date_picker.dart';
import 'specimens/date_range_picker.dart';
import 'specimens/date_time_picker.dart';
import 'specimens/dialog.dart';
import 'specimens/divider.dart';
import 'specimens/empty_state.dart';
import 'specimens/fieldset.dart';
import 'specimens/file_upload.dart';
import 'specimens/form_field.dart';
import 'specimens/icon.dart';
import 'specimens/icon_button.dart';
import 'specimens/link.dart';
import 'specimens/list_row.dart';
import 'specimens/media_card.dart';
import 'specimens/menu.dart';
import 'specimens/navigation_rail.dart';
import 'specimens/number_field.dart';
import 'specimens/pagination.dart';
import 'specimens/pin_input.dart';
import 'specimens/popover.dart';
import 'specimens/progress_bar.dart';
import 'specimens/progress_ring.dart';
import 'specimens/radio_group.dart';
import 'specimens/rating.dart';
import 'specimens/search_field.dart';
import 'specimens/section_header.dart';
import 'specimens/segmented_control.dart';
import 'specimens/select.dart';
import 'specimens/skeleton.dart';
import 'specimens/slider.dart';
import 'specimens/spinner.dart';
import 'specimens/steps.dart';
import 'specimens/switch.dart';
import 'specimens/tab_bar.dart';
import 'specimens/table.dart';
import 'specimens/tabs.dart';
import 'specimens/tag_input.dart';
import 'specimens/text.dart';
import 'specimens/text_field.dart';
import 'specimens/thumbnail.dart';
import 'specimens/time_picker.dart';
import 'specimens/toast.dart';
import 'specimens/toast_queue.dart';
import 'specimens/toggle_group.dart';
import 'specimens/top_bar.dart';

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
    'AlertDialog' => AlertDialogSpecimen(initiallyOpen: initiallyOpen),
    'Avatar' => const AvatarSpecimen(),
    'AvatarStack' => const AvatarStackSpecimen(),
    'Badge' => const BadgeSpecimen(),
    'Banner' => const BannerSpecimen(),
    'BottomSheet' => BottomSheetSpecimen(initiallyOpen: initiallyOpen),
    'Breadcrumb' => const BreadcrumbSpecimen(),
    'Button' => const ButtonSpecimen(),
    'Card' => const CardSpecimen(),
    'Carousel' => const CarouselSpecimen(),
    'Checkbox' => const CheckboxSpecimen(),
    'CheckboxGroup' => const CheckboxGroupSpecimen(),
    'Chip' => const ChipSpecimen(),
    'ChipBar' => const ChipBarSpecimen(),
    'CodeBlock' => const CodeBlockSpecimen(),
    'Collapsible' => const CollapsibleSpecimen(),
    'ColorPicker' => const ColorPickerSpecimen(),
    'Combobox' => const ComboboxSpecimen(),
    'CopyButton' => const CopyButtonSpecimen(),
    'CountBadge' => const CountBadgeSpecimen(),
    'DatePicker' => DatePickerSpecimen(initiallyOpen: initiallyOpen),
    'DateRangePicker' => DateRangePickerSpecimen(initiallyOpen: initiallyOpen),
    'DateTimePicker' => const DateTimePickerSpecimen(),
    'Dialog' => DialogSpecimen(initiallyOpen: initiallyOpen),
    'Divider' => const DividerSpecimen(),
    'EmptyState' => const EmptyStateSpecimen(),
    'Fieldset' => const FieldsetSpecimen(),
    'FileUpload' => const FileUploadSpecimen(),
    'FormField' => const FormFieldSpecimen(),
    'Icon' => const IconSpecimen(),
    'IconButton' => const IconButtonSpecimen(),
    'Link' => const LinkSpecimen(),
    'ListRow' => const ListRowSpecimen(),
    'MediaCard' => const MediaCardSpecimen(),
    'Menu' => MenuSpecimen(initiallyOpen: initiallyOpen),
    'NavigationRail' => const NavigationRailSpecimen(),
    'NumberField' => const NumberFieldSpecimen(),
    'Pagination' => const PaginationSpecimen(),
    'PinInput' => const PinInputSpecimen(),
    'Popover' => PopoverSpecimen(initiallyOpen: initiallyOpen),
    'ProgressBar' => const ProgressBarSpecimen(),
    'ProgressRing' => const ProgressRingSpecimen(),
    'RadioGroup' => const RadioGroupSpecimen(),
    'Rating' => const RatingSpecimen(),
    'SearchField' => const SearchFieldSpecimen(),
    'SectionHeader' => const SectionHeaderSpecimen(),
    'SegmentedControl' => const SegmentedControlSpecimen(),
    'Select' => SelectSpecimen(initiallyOpen: initiallyOpen),
    'Skeleton' => const SkeletonSpecimen(),
    'Slider' => const SliderSpecimen(),
    'Spinner' => const SpinnerSpecimen(),
    'Steps' => const StepsSpecimen(),
    'Switch' => const SwitchSpecimen(),
    'TabBar' => const TabBarSpecimen(),
    'Table' => const TableSpecimen(),
    'Tabs' => const TabsSpecimen(),
    'TagInput' => const TagInputSpecimen(),
    'Text' => const TextSpecimen(),
    'TextField' => const TextFieldSpecimen(),
    'Thumbnail' => const ThumbnailSpecimen(),
    'TimePicker' => const TimePickerSpecimen(),
    'Toast' => ToastSpecimen(initiallyOpen: initiallyOpen),
    'ToastQueue' => const ToastQueueSpecimen(),
    'ToggleGroup' => const ToggleGroupSpecimen(),
    'TopBar' => const TopBarSpecimen(),
    // keep-sorted end
    _ => throw ArgumentError.value(name, 'name', 'Unknown component'),
  };
}
