import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'icon.dart';
import 'labels.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// One media item displayed in a [Lightbox].
@w.immutable
final class LightboxItem {
  const LightboxItem({
    required this.id,
    required this.src,
    required this.alt,
    this.caption,
  });

  final String id;
  final String src;
  final String alt;
  final String? caption;
}

/// Fullscreen media viewer overlay supporting item navigation, zoom toggle,
/// captions, and dismissal.
class Lightbox extends w.StatefulWidget {
  const Lightbox({
    super.key,
    required this.open,
    required this.items,
    this.index = 0,
    this.closeLabel,
    this.previousLabel,
    this.nextLabel,
    this.onIndexChanged,
    this.onOpenChanged,
  });

  final bool open;
  final List<LightboxItem> items;
  final int index;
  final String? closeLabel;
  final String? previousLabel;
  final String? nextLabel;
  final w.ValueChanged<int>? onIndexChanged;
  final w.ValueChanged<bool>? onOpenChanged;

  @override
  w.State<Lightbox> createState() => _LightboxState();
}

class _LightboxState extends w.State<Lightbox> {
  bool _zoomed = false;

  @override
  void didUpdateWidget(Lightbox oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.index != widget.index || !widget.open) {
      _zoomed = false;
    }
  }

  @override
  w.Widget build(w.BuildContext context) {
    if (!widget.open || widget.items.isEmpty) {
      return const w.SizedBox.shrink();
    }
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final colors = theme.colors;
    final safeIndex = widget.index.clamp(0, widget.items.length - 1);
    final item = widget.items[safeIndex];

    return w.Container(
      color: colors.scrim,
      padding: w.EdgeInsets.all(theme.space.s4),
      child: w.Column(
        mainAxisSize: w.MainAxisSize.min,
        crossAxisAlignment: w.CrossAxisAlignment.stretch,
        spacing: theme.space.s3,
        children: [
          w.Row(
            mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${safeIndex + 1} / ${widget.items.length}',
                variant: TextVariant.label,
                tone: TextTone.primary,
              ),
              w.Row(
                mainAxisSize: w.MainAxisSize.min,
                spacing: theme.space.s2,
                children: [
                  Button(
                    label: labels.zoom,
                    onPressed: () => setState(() => _zoomed = !_zoomed),
                    variant: ButtonVariant.secondary,
                    size: ControlSize.sm,
                  ),
                  IconButton(
                    icon: IconName.x,
                    label: widget.closeLabel ?? labels.close,
                    onPressed: () => widget.onOpenChanged?.call(false),
                    variant: ButtonVariant.secondary,
                    size: ControlSize.sm,
                  ),
                ],
              ),
            ],
          ),
          w.Container(
            padding: w.EdgeInsets.all(theme.space.s6),
            decoration: w.BoxDecoration(
              color: colors.backgroundSurface,
              borderRadius: w.BorderRadius.circular(theme.radius.lg),
            ),
            alignment: w.Alignment.center,
            child: w.Transform.scale(
              scale: _zoomed ? 1.5 : 1.0,
              child: item.src.isNotEmpty
                  ? w.Image.network(
                      item.src,
                      semanticLabel: item.alt,
                      fit: w.BoxFit.contain,
                      errorBuilder: (_, _, _) => Icon(
                        IconName.image,
                        size: IconSize.lg,
                        color: colors.textSecondary,
                      ),
                    )
                  : Icon(
                      IconName.image,
                      size: IconSize.lg,
                      color: colors.textSecondary,
                    ),
            ),
          ),
          if (item.caption != null)
            w.Center(
              child: Text(
                item.caption!,
                variant: TextVariant.body,
                tone: TextTone.primary,
              ),
            ),
          if (widget.items.length > 1)
            w.Row(
              mainAxisAlignment: w.MainAxisAlignment.center,
              spacing: theme.space.s3,
              children: [
                Button(
                  label: widget.previousLabel ?? labels.previousSlide,
                  onPressed: () {
                    final prev = safeIndex == 0
                        ? widget.items.length - 1
                        : safeIndex - 1;
                    widget.onIndexChanged?.call(prev);
                  },
                  variant: ButtonVariant.secondary,
                  size: ControlSize.sm,
                ),
                Button(
                  label: widget.nextLabel ?? labels.nextSlide,
                  onPressed: () {
                    final next = safeIndex == widget.items.length - 1
                        ? 0
                        : safeIndex + 1;
                    widget.onIndexChanged?.call(next);
                  },
                  variant: ButtonVariant.secondary,
                  size: ControlSize.sm,
                ),
              ],
            ),
        ],
      ),
    );
  }
}
