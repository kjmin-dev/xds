// Layer 6 of the library's customization (docs/library.md): the variant, size, tone, shape,
// ratio or layout a component takes when the app passes none. The web libraries' and Compose's
// `Defaults` do the same, for the same components and options.

import { createContext, createElement, type ReactNode, useContext, useMemo } from "react";
import type { AgentApprovalTone } from "./AgentApproval.tsx";
import type { AlertDialogTone } from "./AlertDialog.tsx";
import type { AspectRatioRatio } from "./AspectRatio.tsx";
import type { AvatarSize } from "./Avatar.tsx";
import type { BadgeToneStyle } from "./Badge.tsx";
import type { BannerToneStyle } from "./Banner.tsx";
import type { BarListSize, BarListTone } from "./BarList.tsx";
import type { ButtonVariantStyle } from "./Button.tsx";
import type { CardVariantStyle } from "./Card.tsx";
import type { ChartVariant } from "./Chart.tsx";
import type { ChipVariantStyle } from "./Chip.tsx";
import type { CopyButtonSize, CopyButtonVariant } from "./CopyButton.tsx";
import type { DateTimePickerSize } from "./DateTimePicker.tsx";
import type { DescriptionListLayout } from "./DescriptionList.tsx";
import type { DiffViewLayout } from "./DiffView.tsx";
import type { FabSize, FabTone } from "./Fab.tsx";
import type { IconSize } from "./Icon.tsx";
import type { MediaCardProps } from "./MediaCard.tsx";
import type { MeterTone } from "./Meter.tsx";
import type { NativeSelectSize } from "./NativeSelect.tsx";
import type { ProgressRingSize } from "./ProgressRing.tsx";
import type { RatingSize } from "./Rating.tsx";
import type { SkeletonProps } from "./Skeleton.tsx";
import type { SourcesVariant } from "./Sources.tsx";
import type { SparklineTone, SparklineVariant } from "./Sparkline.tsx";
import type { SpinnerSize } from "./Spinner.tsx";
import type { SplitButtonSize, SplitButtonVariant } from "./SplitButton.tsx";
import type { StackLayout } from "./Stack.tsx";
import type { StatusDotSize, StatusDotTone } from "./StatusDot.tsx";
import type { TagInputSize } from "./TagInput.tsx";
import type { TextTone, TextVariantStyle } from "./Text.tsx";
import type { ControlSize } from "./theme.ts";
import type { ThumbnailRatio } from "./Thumbnail.tsx";
import type { ToastTone } from "./toast-queue.ts";
import type { TrackerSize } from "./Tracker.tsx";

/**
 * The options an app may give a component's default for, by component: each one the component
 * contract lists as a set of values. `defaults.test.ts` holds this to design/components.json.
 */
export const DEFAULT_OPTIONS = {
  AgentApproval: ["tone"],
  AlertDialog: ["tone"],
  AspectRatio: ["ratio"],
  Avatar: ["size"],
  AvatarStack: ["size"],
  Badge: ["tone"],
  Banner: ["tone"],
  BarList: ["size", "tone"],
  Button: ["variant", "size"],
  Card: ["variant"],
  Chart: ["variant"],
  Chip: ["variant"],
  CopyButton: ["variant", "size"],
  DateTimePicker: ["size"],
  DescriptionList: ["layout"],
  DiffView: ["layout"],
  Fab: ["size", "tone"],
  Icon: ["size"],
  IconButton: ["variant", "size"],
  MediaCard: ["layout"],
  Meter: ["tone"],
  NativeSelect: ["size"],
  ProgressRing: ["size"],
  Rating: ["size"],
  Skeleton: ["shape"],
  Sources: ["variant"],
  Sparkline: ["variant", "tone"],
  Spinner: ["size"],
  SplitButton: ["variant", "size"],
  Stack: ["layout"],
  StatusDot: ["size", "tone"],
  Steps: ["layout"],
  TagInput: ["size"],
  Text: ["variant", "tone"],
  Thumbnail: ["ratio"],
  Toast: ["tone"],
  ToggleGroup: ["size"],
  Tracker: ["size"],
} as const;

/** What each component takes when the app passes nothing for an option. */
export type ComponentDefaults = {
  AgentApproval?: { tone?: AgentApprovalTone };
  AlertDialog?: { tone?: AlertDialogTone };
  AspectRatio?: { ratio?: AspectRatioRatio };
  Avatar?: { size?: AvatarSize };
  AvatarStack?: { size?: AvatarSize };
  Badge?: { tone?: BadgeToneStyle };
  Banner?: { tone?: BannerToneStyle };
  BarList?: { size?: BarListSize; tone?: BarListTone };
  Button?: { variant?: ButtonVariantStyle; size?: ControlSize };
  Card?: { variant?: CardVariantStyle };
  Chart?: { variant?: ChartVariant };
  Chip?: { variant?: ChipVariantStyle };
  CopyButton?: { variant?: CopyButtonVariant; size?: CopyButtonSize };
  DateTimePicker?: { size?: DateTimePickerSize };
  DescriptionList?: { layout?: DescriptionListLayout };
  DiffView?: { layout?: DiffViewLayout };
  Fab?: { size?: FabSize; tone?: FabTone };
  Icon?: { size?: IconSize };
  IconButton?: { variant?: ButtonVariantStyle; size?: ControlSize };
  MediaCard?: { layout?: NonNullable<MediaCardProps["layout"]> };
  Meter?: { tone?: MeterTone };
  NativeSelect?: { size?: NativeSelectSize };
  ProgressRing?: { size?: ProgressRingSize };
  Rating?: { size?: RatingSize };
  Skeleton?: { shape?: NonNullable<SkeletonProps["shape"]> };
  Sources?: { variant?: SourcesVariant };
  Sparkline?: { variant?: SparklineVariant; tone?: SparklineTone };
  Spinner?: { size?: SpinnerSize };
  SplitButton?: { variant?: SplitButtonVariant; size?: SplitButtonSize };
  Stack?: { layout?: StackLayout };
  StatusDot?: { tone?: StatusDotTone; size?: StatusDotSize };
  Steps?: { layout?: "horizontal" | "vertical" };
  TagInput?: { size?: TagInputSize };
  Text?: { variant?: TextVariantStyle; tone?: TextTone };
  Thumbnail?: { ratio?: ThumbnailRatio };
  Toast?: { tone?: ToastTone };
  ToggleGroup?: { size?: ControlSize };
  Tracker?: { size?: TrackerSize };
};

// The type and the list name the same options, so neither can gain one alone.
type Listed = { [N in keyof typeof DEFAULT_OPTIONS]: (typeof DEFAULT_OPTIONS)[N][number] };
type Typed = { [N in keyof ComponentDefaults]-?: keyof NonNullable<ComponentDefaults[N]> };
({}) as Listed satisfies Typed;
({}) as Typed satisfies Listed;

/** The defaults inside a provider: the outer ones, with what the inner one names replaced. */
export function mergeDefaults(
  outer: ComponentDefaults,
  inner: ComponentDefaults | undefined,
): ComponentDefaults {
  if (!inner) return outer;
  const merged: Record<string, object> = { ...outer };
  for (const [name, options] of Object.entries(inner)) {
    if (!options) continue;
    const defined = Object.fromEntries(
      Object.entries(options).filter(([, value]) => value !== undefined),
    );
    merged[name] = { ...merged[name], ...defined };
  }
  return merged as ComponentDefaults;
}

const DefaultsContext = createContext<ComponentDefaults>({});

/**
 * Gives the components inside it a default for their variant, size, tone, shape, ratio or
 * layout: `<Defaults value={{ Button: { size: "lg" } }}>`. A value the app passes to a component
 * wins. One inside another replaces only the options it names. The parts a component draws
 * itself, such as a banner's action, keep their own options.
 */
export function Defaults({ value, children }: { value: ComponentDefaults; children?: ReactNode }) {
  const outer = useContext(DefaultsContext);
  const merged = useMemo(() => mergeDefaults(outer, value), [outer, value]);
  return createElement(DefaultsContext, { value: merged }, children);
}

/** The defaults the closest `Defaults` gives a component, or none. */
export function useDefaults<N extends keyof ComponentDefaults>(
  name: N,
): NonNullable<ComponentDefaults[N]> {
  return useContext(DefaultsContext)[name] ?? {};
}
