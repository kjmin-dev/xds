import { A2uiDemo } from "./A2uiDemo.tsx";
import { AccordionDemo } from "./AccordionDemo.tsx";
import { AlertDialogDemo } from "./AlertDialogDemo.tsx";
import { AvatarDemo } from "./AvatarDemo.tsx";
import { AvatarStackDemo } from "./AvatarStackDemo.tsx";
import { BadgeDemo } from "./BadgeDemo.tsx";
// The live examples on the component pages: the real components from @acme/ui, not pictures.
// Each one is shown by `/demo/<name>/`, which a component page embeds in a frame of its own so
// the design system's stylesheet and the site's stay apart. Each example is a file of its own
// beside this one, with the options only it uses; DEMOS names them by the path they are shown at.
import { BannerDemo } from "./BannerDemo.tsx";
import { BreadcrumbDemo } from "./BreadcrumbDemo.tsx";
import { ButtonDemo } from "./ButtonDemo.tsx";
import { CardDemo } from "./CardDemo.tsx";
import { CarouselDemo } from "./CarouselDemo.tsx";
import { CheckboxDemo } from "./CheckboxDemo.tsx";
import { CheckboxGroupDemo } from "./CheckboxGroupDemo.tsx";
import { ChipBarDemo } from "./ChipBarDemo.tsx";
import { ChipDemo } from "./ChipDemo.tsx";
import { CodeBlockDemo } from "./CodeBlockDemo.tsx";
import { CollapsibleDemo } from "./CollapsibleDemo.tsx";
import { ColorPickerDemo } from "./ColorPickerDemo.tsx";
import { ComboboxDemo } from "./ComboboxDemo.tsx";
import { CommandPaletteDemo } from "./CommandPaletteDemo.tsx";
import { CopyButtonDemo } from "./CopyButtonDemo.tsx";
import { CountBadgeDemo } from "./CountBadgeDemo.tsx";
import { DatePickerDemo } from "./DatePickerDemo.tsx";
import { DateRangePickerDemo } from "./DateRangePickerDemo.tsx";
import { DateTimePickerDemo } from "./DateTimePickerDemo.tsx";
import { DialogDemo } from "./DialogDemo.tsx";
import { DividerDemo } from "./DividerDemo.tsx";
import { DrawerDemo } from "./DrawerDemo.tsx";
import { EmptyStateDemo } from "./EmptyStateDemo.tsx";
import { FieldsetDemo } from "./FieldsetDemo.tsx";
import { FileUploadDemo } from "./FileUploadDemo.tsx";
import { FormFieldDemo } from "./FormFieldDemo.tsx";
import { HoverCardDemo } from "./HoverCardDemo.tsx";
import { IconButtonDemo } from "./IconButtonDemo.tsx";
import { IconDemo } from "./IconDemo.tsx";
import { KbdDemo } from "./KbdDemo.tsx";
import { LinkDemo } from "./LinkDemo.tsx";
import { ListRowDemo } from "./ListRowDemo.tsx";
import { MediaCardDemo } from "./MediaCardDemo.tsx";
import { MenuDemo } from "./MenuDemo.tsx";
import { NumberFieldDemo } from "./NumberFieldDemo.tsx";
import { PaginationDemo } from "./PaginationDemo.tsx";
import { PinInputDemo } from "./PinInputDemo.tsx";
import { PopoverDemo } from "./PopoverDemo.tsx";
import { ProgressBarDemo } from "./ProgressBarDemo.tsx";
import { ProgressRingDemo } from "./ProgressRingDemo.tsx";
import { RadioGroupDemo } from "./RadioGroupDemo.tsx";
import { RatingDemo } from "./RatingDemo.tsx";
import { SearchFieldDemo } from "./SearchFieldDemo.tsx";
import { SectionHeaderDemo } from "./SectionHeaderDemo.tsx";
import { SegmentedControlDemo } from "./SegmentedControlDemo.tsx";
import { SelectDemo } from "./SelectDemo.tsx";
import { SidebarDemo } from "./SidebarDemo.tsx";
import { SkeletonDemo } from "./SkeletonDemo.tsx";
import { SliderDemo } from "./SliderDemo.tsx";
import { SpinnerDemo } from "./SpinnerDemo.tsx";
import { SplitterDemo } from "./SplitterDemo.tsx";
import { StepsDemo } from "./StepsDemo.tsx";
import { SwitchDemo } from "./SwitchDemo.tsx";
import { TableDemo } from "./TableDemo.tsx";
import { TabsDemo } from "./TabsDemo.tsx";
import { TagInputDemo } from "./TagInputDemo.tsx";
import { TextDemo } from "./TextDemo.tsx";
import { TextFieldDemo } from "./TextFieldDemo.tsx";
import { ThumbnailDemo } from "./ThumbnailDemo.tsx";
import { TimePickerDemo } from "./TimePickerDemo.tsx";
import { ToastDemo } from "./ToastDemo.tsx";
import { ToastQueueDemo } from "./ToastQueueDemo.tsx";
import { ToggleGroupDemo } from "./ToggleGroupDemo.tsx";
import { TooltipDemo } from "./TooltipDemo.tsx";
import { TreeViewDemo } from "./TreeViewDemo.tsx";

// Sorted, one to a line: the order is nobody's, since each name is a page of its own.
const DEMOS = {
  // keep-sorted start by_regex=['^\s*"?([\w-]+)']
  a2ui: A2uiDemo,
  accordion: AccordionDemo,
  "alert-dialog": AlertDialogDemo,
  avatar: AvatarDemo,
  "avatar-stack": AvatarStackDemo,
  badge: BadgeDemo,
  banner: BannerDemo,
  breadcrumb: BreadcrumbDemo,
  button: ButtonDemo,
  card: CardDemo,
  carousel: CarouselDemo,
  checkbox: CheckboxDemo,
  "checkbox-group": CheckboxGroupDemo,
  chip: ChipDemo,
  "chip-bar": ChipBarDemo,
  "code-block": CodeBlockDemo,
  collapsible: CollapsibleDemo,
  "color-picker": ColorPickerDemo,
  combobox: ComboboxDemo,
  "command-palette": CommandPaletteDemo,
  "copy-button": CopyButtonDemo,
  "count-badge": CountBadgeDemo,
  "date-picker": DatePickerDemo,
  "date-range-picker": DateRangePickerDemo,
  "date-time-picker": DateTimePickerDemo,
  dialog: DialogDemo,
  divider: DividerDemo,
  drawer: DrawerDemo,
  "empty-state": EmptyStateDemo,
  fieldset: FieldsetDemo,
  "file-upload": FileUploadDemo,
  "form-field": FormFieldDemo,
  "hover-card": HoverCardDemo,
  icon: IconDemo,
  "icon-button": IconButtonDemo,
  kbd: KbdDemo,
  link: LinkDemo,
  "list-row": ListRowDemo,
  "media-card": MediaCardDemo,
  menu: MenuDemo,
  "number-field": NumberFieldDemo,
  pagination: PaginationDemo,
  "pin-input": PinInputDemo,
  popover: PopoverDemo,
  "progress-bar": ProgressBarDemo,
  "progress-ring": ProgressRingDemo,
  "radio-group": RadioGroupDemo,
  rating: RatingDemo,
  "search-field": SearchFieldDemo,
  "section-header": SectionHeaderDemo,
  "segmented-control": SegmentedControlDemo,
  select: SelectDemo,
  sidebar: SidebarDemo,
  skeleton: SkeletonDemo,
  slider: SliderDemo,
  spinner: SpinnerDemo,
  splitter: SplitterDemo,
  steps: StepsDemo,
  switch: SwitchDemo,
  table: TableDemo,
  tabs: TabsDemo,
  "tag-input": TagInputDemo,
  text: TextDemo,
  "text-field": TextFieldDemo,
  thumbnail: ThumbnailDemo,
  "time-picker": TimePickerDemo,
  toast: ToastDemo,
  "toast-queue": ToastQueueDemo,
  "toggle-group": ToggleGroupDemo,
  tooltip: TooltipDemo,
  "tree-view": TreeViewDemo,
  // keep-sorted end
} as const;

export type DemoName = keyof typeof DEMOS;
export const DEMO_NAMES = Object.keys(DEMOS) as DemoName[];

export function Demo({ name }: { name: DemoName }) {
  const Example = DEMOS[name];
  return <Example />;
}
