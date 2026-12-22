import 'dart:ui' show SemanticsRole;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'icon.dart';
import 'labels.dart';
import 'modals.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// One media item displayed in a [Lightbox].
@w.immutable
final class LightboxItem {
  const LightboxItem({
    required this.id,
    this.src,
    required this.alt,
    this.caption,
  });

  final String id;

  /// The address of the picture. Without one, the item is a placeholder.
  final String? src;
  final String alt;
  final String? caption;
}

/// Fullscreen media viewer over the page, supporting item navigation, zoom toggle, captions, and
/// dismissal.
///
/// The previous and next controls, Left and Right on a keyboard and a swipe move between the
/// items, and stop at the ends. It takes the focus, and closes with its close button, Escape or
/// Back.
class Lightbox extends w.StatelessWidget {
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
  w.Widget build(w.BuildContext context) => ModalPanel(
    open: open && items.isNotEmpty,
    onClose: () => onOpenChanged?.call(false),
    entry: PanelEntry.fade,
    closeLabel: closeLabel ?? Labels.of(context).close,
    child: items.isEmpty ? const w.SizedBox.shrink() : _Viewer(lightbox: this),
  );
}

class _Viewer extends w.StatefulWidget {
  const _Viewer({required this.lightbox});
  final Lightbox lightbox;

  @override
  w.State<_Viewer> createState() => _ViewerState();
}

class _ViewerState extends w.State<_Viewer> {
  bool _zoomed = false;

  int _indexOf(Lightbox lightbox) =>
      lightbox.index.clamp(0, lightbox.items.length - 1);
  int get _index => _indexOf(widget.lightbox);

  @override
  void didUpdateWidget(_Viewer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_indexOf(oldWidget.lightbox) != _index) _zoomed = false;
  }

  void _move(int step) {
    final next = _index + step;
    if (next < 0 || next >= widget.lightbox.items.length) return;
    widget.lightbox.onIndexChanged?.call(next);
  }

  w.Widget _picture(AcmeThemeData theme, LightboxItem item) {
    final placeholder = w.Center(
      child: Icon(
        IconName.image,
        size: IconSize.lg,
        color: theme.colors.textSecondary,
      ),
    );
    final src = item.src;
    if (src == null || src.isEmpty) {
      return w.Semantics(image: true, label: item.alt, child: placeholder);
    }
    return w.Image.network(
      src,
      key: w.ValueKey(src),
      semanticLabel: item.alt,
      fit: w.BoxFit.contain,
      errorBuilder: (_, _, _) => placeholder,
    );
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final colors = theme.colors;
    final lightbox = widget.lightbox;
    final index = _index, length = lightbox.items.length;
    final item = lightbox.items[index];
    final rtl = w.Directionality.of(context) == w.TextDirection.rtl;
    final forward = rtl ? -1 : 1;

    w.Widget step(int by, IconName icon, String label) {
      final off = index + by < 0 || index + by >= length;
      return IconButton(
        icon: icon,
        label: label,
        onPressed: off ? null : () => _move(by),
        disabled: off,
        variant: ButtonVariant.secondary,
      );
    }

    final picture = _picture(theme, item);
    return w.CallbackShortcuts(
      bindings: {
        const w.SingleActivator(LogicalKeyboardKey.arrowRight): () =>
            _move(forward),
        const w.SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
            _move(-forward),
      },
      // A scope of its own keeps the keys heard when the button that had the focus is at the end
      // and turns itself off.
      child: w.FocusScope(
        autofocus: true,
        child: w.Semantics(
          container: true,
          explicitChildNodes: true,
          scopesRoute: true,
          namesRoute: true,
          role: SemanticsRole.dialog,
          label: item.alt,
          child: w.ColoredBox(
            color: colors.backgroundBase,
            child: w.SafeArea(
              child: w.Padding(
                padding: w.EdgeInsets.all(theme.space.s4),
                child: w.Column(
                  crossAxisAlignment: w.CrossAxisAlignment.stretch,
                  spacing: theme.space.s3,
                  children: [
                    w.Row(
                      spacing: theme.space.s2,
                      children: [
                        w.Expanded(
                          child: Text(
                            '${index + 1} / $length',
                            variant: TextVariant.label,
                            tone: TextTone.primary,
                          ),
                        ),
                        Button(
                          label: labels.zoom,
                          onPressed: () => setState(() => _zoomed = !_zoomed),
                          selected: _zoomed,
                          variant: ButtonVariant.secondary,
                          size: ControlSize.sm,
                        ),
                        IconButton(
                          icon: IconName.x,
                          label: lightbox.closeLabel ?? labels.close,
                          onPressed: () => lightbox.onOpenChanged?.call(false),
                          variant: ButtonVariant.secondary,
                          size: ControlSize.sm,
                        ),
                      ],
                    ),
                    w.Expanded(
                      child: w.ClipRect(
                        child: _zoomed
                            // Larger than the view, it is moved by a finger.
                            ? w.LayoutBuilder(
                                builder: (_, constraints) => _Enlarged(
                                  key: w.ValueKey(item.id),
                                  size: constraints.biggest,
                                  child: picture,
                                ),
                              )
                            : w.GestureDetector(
                                behavior: w.HitTestBehavior.opaque,
                                excludeFromSemantics: true,
                                onHorizontalDragEnd: (drag) {
                                  final flick = drag.primaryVelocity ?? 0;
                                  if (flick != 0) {
                                    _move(flick < 0 ? forward : -forward);
                                  }
                                },
                                child: picture,
                              ),
                      ),
                    ),
                    if (item.caption case final caption?)
                      w.Semantics(
                        container: true,
                        liveRegion: true,
                        child: Text(
                          caption,
                          variant: TextVariant.body,
                          tone: TextTone.primary,
                        ),
                      ),
                    if (length > 1)
                      w.Row(
                        mainAxisAlignment: w.MainAxisAlignment.center,
                        spacing: theme.space.s3,
                        children: [
                          step(
                            -1,
                            rtl ? IconName.chevronRight : IconName.chevronLeft,
                            lightbox.previousLabel ?? labels.previousSlide,
                          ),
                          step(
                            1,
                            rtl ? IconName.chevronLeft : IconName.chevronRight,
                            lightbox.nextLabel ?? labels.nextSlide,
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A picture at twice its size, from its middle, that a finger moves and pinches.
class _Enlarged extends w.StatefulWidget {
  const _Enlarged({super.key, required this.size, required this.child});
  final w.Size size;
  final w.Widget child;

  @override
  w.State<_Enlarged> createState() => _EnlargedState();
}

class _EnlargedState extends w.State<_Enlarged> {
  late final _view = w.TransformationController(
    w.Matrix4.identity()
      ..translateByDouble(-widget.size.width / 2, -widget.size.height / 2, 0, 1)
      ..scaleByDouble(2, 2, 1, 1),
  );

  @override
  void dispose() {
    _view.dispose();
    super.dispose();
  }

  @override
  w.Widget build(w.BuildContext context) => w.InteractiveViewer(
    transformationController: _view,
    minScale: 1,
    maxScale: 4,
    child: w.SizedBox.fromSize(size: widget.size, child: widget.child),
  );
}
