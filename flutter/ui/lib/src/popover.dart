import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart';
import 'labels.dart';
import 'modals.dart';
import 'overlay_scope.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

/// The side of its trigger a [Popover] opens on, where there is room.
enum PopoverPlacement { bottom, top }

/// Details or a short task that do not need the whole screen: a few lines of text, a short
/// form, an action or two. The app keeps whether it is open and changes it in
/// [onOpenChanged].
///
/// With a pointer it is a surface beside the control that opens it, titled with [title] and
/// with a close button named by [closeLabel]; a press outside, Escape or the close button
/// closes it. On touch it is a [BottomSheet] titled with [title] instead, since a surface beside
/// a control leaves too little room for a finger and the keyboard hides it as soon as a field
/// in it takes the focus; there [placement] changes nothing.
class Popover extends StatefulWidget {
  const Popover({
    super.key,
    required this.title,
    required this.open,
    required this.onOpenChanged,
    required this.trigger,
    this.child,
    this.placement = PopoverPlacement.bottom,
    this.closeLabel,
  });
  final String title;
  final bool open;
  final ValueChanged<bool> onOpenChanged;

  /// The control that opens it, given what a press on it does: it opens the popover, and with
  /// a pointer closes the open one, as on the web. A screen reader hears whether it is open.
  final Widget Function(VoidCallback show) trigger;

  /// What it holds, under its title.
  final Widget? child;
  final PopoverPlacement placement;

  /// Names the close button, and on touch the area outside the sheet: the `close` of the
  /// closest [Labels] unless set.
  final String? closeLabel;

  @override
  State<Popover> createState() => _PopoverState();
}

class _PopoverState extends State<Popover> {
  final _controller = MenuController();
  final _group = Object();
  bool get _pointer => AcmeTheme.of(context).input == Input.pointer;

  @override
  void initState() {
    super.initState();
    if (widget.open) _sync();
  }

  @override
  void didUpdateWidget(Popover old) {
    super.didUpdateWidget(old);
    if (old.open != widget.open) _sync();
  }

  // The anchor opens and closes in the frame after the app's change, once it is laid out.
  void _sync() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_pointer) return;
      if (widget.open && !_controller.isOpen) {
        _controller.open();
      } else if (!widget.open && _controller.isOpen) {
        _controller.close();
      }
    });
  }

  void _show() {
    if (!widget.open) {
      widget.onOpenChanged(true);
    } else if (_pointer) {
      _hide();
    }
  }

  void _hide() {
    if (widget.open) widget.onOpenChanged(false);
  }

  Widget _trigger() =>
      Semantics(expanded: widget.open, child: widget.trigger(_show));

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    if (!_pointer) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _trigger(),
          BottomSheet(
            open: widget.open,
            title: widget.title,
            closeLabel: widget.closeLabel,
            onClose: _hide,
            child: widget.child ?? const SizedBox.shrink(),
          ),
        ],
      );
    }
    final around = PressGroups.of(context);
    return RawMenuAnchor(
      controller: _controller,
      onOpen: () => setState(() {}),
      // The anchor closes by itself when the window changes size or the page scrolls, or with
      // the overlay it is in: the app hears of it here.
      onClose: () {
        _hide();
        setState(() {});
      },
      // A press on the control is its own to answer, not one outside the surface.
      builder: (_, _, _) => TapRegion(groupId: _group, child: _trigger()),
      overlayBuilder: (context, info) {
        final rect = info.anchorRect, screen = info.overlaySize;
        // Six times `space.12`: room for a short form or a few lines of text.
        final width = math.min(
          theme.space.s12 * 6,
          math.max(0.0, screen.width - 2 * theme.space.s4),
        );
        final left =
            (Directionality.of(context) == TextDirection.ltr
                    ? rect.left
                    : rect.right - width)
                .clamp(0.0, math.max(0.0, screen.width - width));
        final below = screen.height - rect.bottom - theme.space.s1;
        final above = rect.top - theme.space.s1;
        // Room enough for a title and a line or two; otherwise the side with more.
        final room = theme.space.s16 * 3;
        final up = switch (widget.placement) {
          PopoverPlacement.bottom => below < room && above > below,
          PopoverPlacement.top => !(above < room && below > above),
        };
        return Positioned(
          left: left.toDouble(),
          width: width,
          top: up ? null : rect.bottom + theme.space.s1,
          bottom: up ? screen.height - rect.top + theme.space.s1 : null,
          // The anchor does not close on a press outside by itself. Its own group is the one of
          // the menus opened in the surface, which it closes on a press outside it, so the
          // surface and what opens from it are a part of it too.
          child: OverlayRegion(
            outer: {...around, info.tapRegionGroupId}.toList(),
            group: _group,
            onPressOutside: _hide,
            child: _PopoverSurface(
              title: widget.title,
              closeLabel: widget.closeLabel,
              maxHeight: math.max(0, up ? above : below),
              onClose: _hide,
              child: widget.child,
            ),
          ),
        );
      },
    );
  }
}

class _PopoverSurface extends StatelessWidget {
  const _PopoverSurface({
    required this.title,
    required this.closeLabel,
    required this.maxHeight,
    required this.onClose,
    required this.child,
  });
  final String title;
  final String? closeLabel;
  final double maxHeight;
  final VoidCallback onClose;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return CallbackShortcuts(
      bindings: {const SingleActivator(LogicalKeyboardKey.escape): onClose},
      // The surface takes the focus as it opens, so a screen reader reads its title first and
      // Escape reaches it.
      child: Focus(
        autofocus: true,
        child: Semantics(
          container: true,
          role: SemanticsRole.dialog,
          label: title,
          explicitChildNodes: true,
          child: Container(
            constraints: BoxConstraints(maxHeight: maxHeight),
            decoration: BoxDecoration(
              color: c.popoverBackground,
              border: Border.all(
                color: c.popoverBorder,
                width: theme.border.widthThin,
              ),
              borderRadius: BorderRadius.circular(theme.radius.lg),
              boxShadow: [theme.shadow.raised.toBoxShadow()],
            ),
            padding: EdgeInsets.all(theme.space.s4),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: theme.space.s2,
                children: [
                  Row(
                    spacing: theme.space.s2,
                    children: [
                      Expanded(
                        child: Semantics(
                          header: true,
                          child: Text(
                            title,
                            style: theme.text(
                              theme.typography.heading,
                              c.popoverTitle,
                            ),
                          ),
                        ),
                      ),
                      // The close button's own room around its icon reaches into the
                      // padding, so its icon lines up with the edge, as on the web.
                      Transform.translate(
                        offset: Offset(
                          Directionality.of(context) == TextDirection.ltr
                              ? theme.space.s2
                              : -theme.space.s2,
                          0,
                        ),
                        child: IconButton(
                          icon: IconName.x,
                          label: closeLabel ?? Labels.of(context).close,
                          variant: ButtonVariant.ghost,
                          size: ControlSize.sm,
                          onPressed: onClose,
                        ),
                      ),
                    ],
                  ),
                  ?child,
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
