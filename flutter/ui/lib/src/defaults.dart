// Layer 6 of the library's customization (docs/library.md): the variant, size, tone, shape,
// ratio or layout a component takes when the app passes none. The web libraries' `Defaults`,
// Compose's, React Native's and GPUI's do the same, for the same components and options.

import 'package:flutter/widgets.dart';

import 'alert_dialog.dart' show AlertDialogTone;
import 'avatars.dart' show AvatarSize;
import 'badges.dart' show BadgeToneStyle, BannerToneStyle;
import 'button.dart' show ButtonVariantStyle, ControlSize;
import 'cards.dart' show CardVariantStyle, MediaLayout, ThumbnailRatio;
import 'choices.dart' show ChipVariantStyle;
import 'copy_button.dart' show CopyButtonSize, CopyButtonVariant;
import 'date_time_picker.dart' show DateTimePickerSize;
import 'icon.dart' show IconSize;
import 'indicators.dart' show SkeletonShape;
import 'progress_ring.dart' show ProgressRingSize;
import 'steps.dart' show StepsLayout;
import 'tag_input.dart' show TagInputSize;
import 'text.dart' show TextTone, TextVariantStyle;

/// The defaults of an `AlertDialog`.
@immutable
final class AlertDialogDefaults {
  const AlertDialogDefaults({this.tone});
  final AlertDialogTone? tone;
}

/// The defaults of a `CopyButton`.
@immutable
final class CopyButtonDefaults {
  const CopyButtonDefaults({this.variant, this.size});
  final CopyButtonVariant? variant;
  final CopyButtonSize? size;
}

/// The defaults of a `DateTimePicker`.
@immutable
final class DateTimePickerDefaults {
  const DateTimePickerDefaults({this.size});
  final DateTimePickerSize? size;
}

/// The defaults of a `TagInput`.
@immutable
final class TagInputDefaults {
  const TagInputDefaults({this.size});
  final TagInputSize? size;
}

/// The defaults of an `Avatar`.
@immutable
final class AvatarDefaults {
  const AvatarDefaults({this.size});
  final AvatarSize? size;
}

/// The defaults of an `AvatarStack`.
@immutable
final class AvatarStackDefaults {
  const AvatarStackDefaults({this.size});
  final AvatarSize? size;
}

/// The defaults of a `Badge`.
@immutable
final class BadgeDefaults {
  const BadgeDefaults({this.tone});
  final BadgeToneStyle? tone;
}

/// The defaults of a `Banner`.
@immutable
final class BannerDefaults {
  const BannerDefaults({this.tone});
  final BannerToneStyle? tone;
}

/// The defaults of a `Button`.
@immutable
final class ButtonDefaults {
  const ButtonDefaults({this.variant, this.size});
  final ButtonVariantStyle? variant;
  final ControlSize? size;
}

/// The defaults of a `Card`.
@immutable
final class CardDefaults {
  const CardDefaults({this.variant});
  final CardVariantStyle? variant;
}

/// The defaults of a `Chip`.
@immutable
final class ChipDefaults {
  const ChipDefaults({this.variant});
  final ChipVariantStyle? variant;
}

/// The defaults of an `Icon`.
@immutable
final class IconDefaults {
  const IconDefaults({this.size});
  final IconSize? size;
}

/// The defaults of an `IconButton`.
@immutable
final class IconButtonDefaults {
  const IconButtonDefaults({this.variant, this.size});
  final ButtonVariantStyle? variant;
  final ControlSize? size;
}

/// The defaults of a `MediaCard`.
@immutable
final class MediaCardDefaults {
  const MediaCardDefaults({this.layout});
  final MediaLayout? layout;
}

/// The defaults of a `ProgressRing`.
@immutable
final class ProgressRingDefaults {
  const ProgressRingDefaults({this.size});
  final ProgressRingSize? size;
}

/// The defaults of a `Rating`.
@immutable
final class RatingDefaults {
  const RatingDefaults({this.size});
  final ControlSize? size;
}

@immutable
final class StepsDefaults {
  const StepsDefaults({this.layout});
  final StepsLayout? layout;
}

/// The defaults of a `Skeleton`.
@immutable
final class SkeletonDefaults {
  const SkeletonDefaults({this.shape});
  final SkeletonShape? shape;
}

/// The defaults of a `Spinner`.
@immutable
final class SpinnerDefaults {
  const SpinnerDefaults({this.size});
  final ControlSize? size;
}

/// The defaults of a `Text`.
@immutable
final class TextDefaults {
  const TextDefaults({this.variant, this.tone});
  final TextVariantStyle? variant;
  final TextTone? tone;
}

/// The defaults of a `Thumbnail`.
@immutable
final class ThumbnailDefaults {
  const ThumbnailDefaults({this.ratio});
  final ThumbnailRatio? ratio;
}

/// The defaults of a `ToggleGroup`.
@immutable
final class ToggleGroupDefaults {
  const ToggleGroupDefaults({this.size});
  final ControlSize? size;
}

/// What the components inside [Defaults] take for an option they are given no value for. An
/// option left null keeps the value of the [Defaults] around this one, or else the component's
/// own default.
@immutable
final class ComponentDefaults {
  const ComponentDefaults({
    this.alertDialog = const AlertDialogDefaults(),
    this.avatar = const AvatarDefaults(),
    this.avatarStack = const AvatarStackDefaults(),
    this.badge = const BadgeDefaults(),
    this.banner = const BannerDefaults(),
    this.button = const ButtonDefaults(),
    this.card = const CardDefaults(),
    this.chip = const ChipDefaults(),
    this.copyButton = const CopyButtonDefaults(),
    this.dateTimePicker = const DateTimePickerDefaults(),
    this.icon = const IconDefaults(),
    this.iconButton = const IconButtonDefaults(),
    this.mediaCard = const MediaCardDefaults(),
    this.progressRing = const ProgressRingDefaults(),
    this.rating = const RatingDefaults(),
    this.steps = const StepsDefaults(),
    this.skeleton = const SkeletonDefaults(),
    this.spinner = const SpinnerDefaults(),
    this.tagInput = const TagInputDefaults(),
    this.text = const TextDefaults(),
    this.thumbnail = const ThumbnailDefaults(),
    this.toggleGroup = const ToggleGroupDefaults(),
  });

  final AlertDialogDefaults alertDialog;
  final AvatarDefaults avatar;
  final AvatarStackDefaults avatarStack;
  final BadgeDefaults badge;
  final BannerDefaults banner;
  final ButtonDefaults button;
  final CardDefaults card;
  final ChipDefaults chip;
  final CopyButtonDefaults copyButton;
  final DateTimePickerDefaults dateTimePicker;
  final IconDefaults icon;
  final IconButtonDefaults iconButton;
  final MediaCardDefaults mediaCard;
  final ProgressRingDefaults progressRing;
  final RatingDefaults rating;
  final StepsDefaults steps;
  final SkeletonDefaults skeleton;
  final SpinnerDefaults spinner;
  final TagInputDefaults tagInput;
  final TextDefaults text;
  final ThumbnailDefaults thumbnail;
  final ToggleGroupDefaults toggleGroup;

  /// These defaults with every option [inner] gives in place of this one's.
  ComponentDefaults merge(ComponentDefaults inner) => ComponentDefaults(
    alertDialog: AlertDialogDefaults(
      tone: inner.alertDialog.tone ?? alertDialog.tone,
    ),
    avatar: AvatarDefaults(size: inner.avatar.size ?? avatar.size),
    avatarStack: AvatarStackDefaults(
      size: inner.avatarStack.size ?? avatarStack.size,
    ),
    badge: BadgeDefaults(tone: inner.badge.tone ?? badge.tone),
    banner: BannerDefaults(tone: inner.banner.tone ?? banner.tone),
    button: ButtonDefaults(
      variant: inner.button.variant ?? button.variant,
      size: inner.button.size ?? button.size,
    ),
    card: CardDefaults(variant: inner.card.variant ?? card.variant),
    chip: ChipDefaults(variant: inner.chip.variant ?? chip.variant),
    copyButton: CopyButtonDefaults(
      variant: inner.copyButton.variant ?? copyButton.variant,
      size: inner.copyButton.size ?? copyButton.size,
    ),
    dateTimePicker: DateTimePickerDefaults(
      size: inner.dateTimePicker.size ?? dateTimePicker.size,
    ),
    icon: IconDefaults(size: inner.icon.size ?? icon.size),
    iconButton: IconButtonDefaults(
      variant: inner.iconButton.variant ?? iconButton.variant,
      size: inner.iconButton.size ?? iconButton.size,
    ),
    steps: StepsDefaults(layout: inner.steps.layout ?? steps.layout),
    mediaCard: MediaCardDefaults(
      layout: inner.mediaCard.layout ?? mediaCard.layout,
    ),
    progressRing: ProgressRingDefaults(
      size: inner.progressRing.size ?? progressRing.size,
    ),
    rating: RatingDefaults(size: inner.rating.size ?? rating.size),
    skeleton: SkeletonDefaults(shape: inner.skeleton.shape ?? skeleton.shape),
    spinner: SpinnerDefaults(size: inner.spinner.size ?? spinner.size),
    tagInput: TagInputDefaults(size: inner.tagInput.size ?? tagInput.size),
    text: TextDefaults(
      variant: inner.text.variant ?? text.variant,
      tone: inner.text.tone ?? text.tone,
    ),
    thumbnail: ThumbnailDefaults(
      ratio: inner.thumbnail.ratio ?? thumbnail.ratio,
    ),
    toggleGroup: ToggleGroupDefaults(
      size: inner.toggleGroup.size ?? toggleGroup.size,
    ),
  );
}

/// Gives the components inside it a default for their variant, size, tone, shape, ratio or
/// layout: `Defaults(value: ComponentDefaults(button: ButtonDefaults(size: ControlSize.lg)))`.
/// A value the app passes to a component wins. One inside another replaces only the options it
/// names. The parts a component draws itself, such as a banner's action, keep their own options.
class Defaults extends StatelessWidget {
  const Defaults({super.key, required this.value, required this.child});

  final ComponentDefaults value;
  final Widget child;

  /// The defaults in effect: those of every [Defaults] around [context], merged.
  static ComponentDefaults of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_DefaultsScope>()?.value ??
      const ComponentDefaults();

  @override
  Widget build(BuildContext context) =>
      _DefaultsScope(value: of(context).merge(value), child: child);
}

class _DefaultsScope extends InheritedWidget {
  const _DefaultsScope({required this.value, required super.child});

  final ComponentDefaults value;

  @override
  bool updateShouldNotify(_DefaultsScope oldWidget) =>
      !_same(value, oldWidget.value);
}

bool _same(ComponentDefaults a, ComponentDefaults b) =>
    a.alertDialog.tone == b.alertDialog.tone &&
    a.avatar.size == b.avatar.size &&
    a.avatarStack.size == b.avatarStack.size &&
    a.badge.tone == b.badge.tone &&
    a.banner.tone == b.banner.tone &&
    a.button.variant == b.button.variant &&
    a.button.size == b.button.size &&
    a.card.variant == b.card.variant &&
    a.chip.variant == b.chip.variant &&
    a.copyButton.variant == b.copyButton.variant &&
    a.copyButton.size == b.copyButton.size &&
    a.dateTimePicker.size == b.dateTimePicker.size &&
    a.icon.size == b.icon.size &&
    a.iconButton.variant == b.iconButton.variant &&
    a.iconButton.size == b.iconButton.size &&
    a.mediaCard.layout == b.mediaCard.layout &&
    a.progressRing.size == b.progressRing.size &&
    a.rating.size == b.rating.size &&
    a.steps.layout == b.steps.layout &&
    a.skeleton.shape == b.skeleton.shape &&
    a.spinner.size == b.spinner.size &&
    a.tagInput.size == b.tagInput.size &&
    a.text.variant == b.text.variant &&
    a.text.tone == b.text.tone &&
    a.thumbnail.ratio == b.thumbnail.ratio &&
    a.toggleGroup.size == b.toggleGroup.size;
