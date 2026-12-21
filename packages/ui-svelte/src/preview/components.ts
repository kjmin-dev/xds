import type { ComponentName, Components, Lacking } from "@acme/ui-core/preview";
import type { Component, Snippet } from "svelte";
import {
  // keep-sorted start

  Accordion,
  AlertDialog,
  Avatar,
  AvatarStack,
  Badge,
  Banner,
  BarList,
  Breadcrumb,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  Chart,
  Checkbox,
  CheckboxGroup,
  Chip,
  ChipBar,
  CodeBlock,
  Collapsible,
  ColorPicker,
  Combobox,
  CommandPalette,
  CopyButton,
  CountBadge,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  Defaults,
  DescriptionList,
  Dialog,
  Divider,
  Drawer,
  EmptyState,
  Fieldset,
  FileUpload,
  FormField,
  HoverCard,
  Icon,
  IconButton,
  InputGroup,
  Kbd,
  Labels,
  Link,
  ListRow,
  MediaCard,
  Menu,
  Meter,
  NumberField,
  Pagination,
  PinInput,
  Popover,
  ProgressBar,
  ProgressRing,
  RadioGroup,
  Rating,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Select,
  Sidebar,
  Skeleton,
  Slider,
  Sparkline,
  Spinner,
  SplitButton,
  Splitter,
  StatCard,
  StatusDot,
  Steps,
  Switch,
  Table,
  Tabs,
  TagInput,
  Text,
  TextField,
  Thumbnail,
  TimePicker,
  Timeline,
  Toast,
  ToastQueue,
  ToggleGroup,
  Tooltip,
  Tracker,
  TreeView,
  // keep-sorted end
} from "../index.ts";

type ComponentTable = { readonly [N in ComponentName]: Component<Components<Snippet>[N]> };

/**
 * Every component the data can name, each taking the props the data gives it, with a snippet
 * for each node. They are imported by name: a namespace import of the entry would put every
 * component in the chunk that the app's own screens load too.
 */
const components = {
  // keep-sorted start

  Accordion,
  AlertDialog,
  Avatar,
  AvatarStack,
  Badge,
  Banner,
  BarList,
  Breadcrumb,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  Chart,
  Checkbox,
  CheckboxGroup,
  Chip,
  ChipBar,
  CodeBlock,
  Collapsible,
  ColorPicker,
  Combobox,
  CommandPalette,
  CopyButton,
  CountBadge,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  Defaults,
  DescriptionList,
  Dialog,
  Divider,
  Drawer,
  EmptyState,
  Fieldset,
  FileUpload,
  FormField,
  HoverCard,
  Icon,
  IconButton,
  InputGroup,
  Kbd,
  Labels,
  Link,
  ListRow,
  MediaCard,
  Menu,
  Meter,
  NumberField,
  Pagination,
  PinInput,
  Popover,
  ProgressBar,
  ProgressRing,
  RadioGroup,
  Rating,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Select,
  Sidebar,
  Skeleton,
  Slider,
  Sparkline,
  Spinner,
  SplitButton,
  Splitter,
  StatCard,
  StatusDot,
  Steps,
  Switch,
  Table,
  Tabs,
  TagInput,
  Text,
  TextField,
  Thumbnail,
  TimePicker,
  Timeline,
  Toast,
  ToastQueue,
  ToggleGroup,
  Tooltip,
  Tracker,
  TreeView,
  // keep-sorted end
} satisfies ComponentTable;

/**
 * The table under a type of its own: inferred, its type would name the class that Svelte gives
 * each component, which a declaration file cannot name, and the published package would ship
 * this module without one.
 */
export const COMPONENTS: ComponentTable = components;

/**
 * Components to draw in place of the library's, by name: an app's ejected copies (`xds eject`),
 * which the design preview then shows as it shows the library's.
 */
export type PreviewComponents = Partial<ComponentTable>;

/** The context that Preview hands PreviewComponents to each component of the screen in. */
export const COMPONENTS_KEY = Symbol("preview components");

// `satisfies` checks the type of each prop a component takes against the data's, but lets a
// component lack one (see Lacking). This names each component that lacks any, with the props it
// lacks.
type Taken<C> = C extends Component<infer P> ? keyof P : never;
type Lacks<N extends ComponentName> = Lacking<N, Taken<(typeof components)[N]>>;
({}) satisfies { [N in ComponentName as [Lacks<N>] extends [never] ? never : N]: Lacks<N> };
