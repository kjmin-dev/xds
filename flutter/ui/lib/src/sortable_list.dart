import 'dart:ui' show SemanticsRole;

import 'package:flutter/gestures.dart' show DragStartBehavior;
import 'package:flutter/rendering.dart' show RenderBox;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'haptics.dart';
import 'icon.dart';
import 'labels.dart';
import 'springs.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// One item in a [SortableList].
@w.immutable
final class SortableListItem {
  const SortableListItem({
    required this.id,
    required this.label,
    this.description,
    this.disabled = false,
  });

  final String id;
  final String label;
  final String? description;

  /// Whether the item keeps its place, and the others are reordered around it.
  final bool disabled;
}

/// The items' ids with [id] at the [place]th of the places that change hands: a disabled item
/// keeps its own.
@w.visibleForTesting
List<String> reordered(List<SortableListItem> items, String id, int place) {
  final free = [
    for (final item in items)
      if (!item.disabled) item.id,
  ];
  free
    ..remove(id)
    ..insert(place.clamp(0, free.length), id);
  var next = 0;
  return [for (final item in items) item.disabled ? item.id : free[next++]];
}

/// Reorderable list. A row is dragged by its handle while the others make room, and the new order
/// goes to [onReorder] as it is let go; Escape puts it back. Each row also has buttons that move
/// it up and down, which the keyboard and assistive technology use.
class SortableList extends w.StatefulWidget {
  const SortableList({
    super.key,
    required this.label,
    required this.items,
    this.disabled = false,
    this.moveUpLabel,
    this.moveDownLabel,
    this.onReorder,
  });

  final String label;
  final List<SortableListItem> items;
  final bool disabled;
  final String? moveUpLabel;
  final String? moveDownLabel;
  final w.ValueChanged<List<String>>? onReorder;

  @override
  w.State<SortableList> createState() => _SortableListState();
}

/// A row off its place: under the finger, or on its way to the place it was let go over.
class _Lifted {
  _Lifted({
    required this.id,
    required this.heights,
    required this.gap,
    required this.top,
    required this.grab,
    required this.finger,
    required this.order,
  });
  final String id;
  final Map<String, double> heights;
  final double gap;

  /// Where the row is in the list, and where in the row the finger holds it.
  double top;
  final double grab;

  /// Where the finger is on the screen, which stays as the page scrolls under it.
  w.Offset finger;

  /// The order the list is let go in now.
  List<String> order;
  bool released = false;

  double topOf(String id, List<String> order) {
    var top = 0.0;
    for (final other in order) {
      if (other == id) break;
      top += heights[other]! + gap;
    }
    return top;
  }
}

class _SortableListState extends w.State<SortableList>
    with w.SingleTickerProviderStateMixin {
  final _column = w.GlobalKey();
  final _rows = <String, w.GlobalKey>{};
  _Lifted? _lifted;
  w.EdgeDraggingAutoScroller? _scroller;

  /// How much of the way to its place a row that was let go has before it.
  late final _away = w.AnimationController.unbounded(vsync: this, value: 0);

  List<String> get _ids => [for (final item in widget.items) item.id];

  @override
  void didUpdateWidget(SortableList oldWidget) {
    super.didUpdateWidget(oldWidget);
    final lifted = _lifted;
    if (lifted == null) return;
    // Items that came or went under the finger: the places it moved among are no more.
    final ids = _ids.toSet();
    if (ids.length != lifted.heights.length ||
        !ids.containsAll(lifted.heights.keys)) {
      _drop();
    } else if (!lifted.released && widget.disabled) {
      _release(cancelled: true);
    }
  }

  @override
  void dispose() {
    w.FocusManager.instance.removeEarlyKeyEventHandler(_key);
    _scroller?.stopAutoScroll();
    _away.dispose();
    super.dispose();
  }

  void _drop() {
    w.FocusManager.instance.removeEarlyKeyEventHandler(_key);
    _scroller?.stopAutoScroll();
    _lifted = null;
  }

  void _lift(String id, w.Offset finger) {
    if (_lifted case final before? when before.released) _drop();
    final column = _column.currentContext!.findRenderObject()! as RenderBox;
    final row = _rows[id]!.currentContext!.findRenderObject()! as RenderBox;
    final top = row.localToGlobal(w.Offset.zero, ancestor: column).dy;
    setState(() {
      _lifted = _Lifted(
        id: id,
        heights: {
          for (final other in _ids)
            other: _rows[other]!.currentContext!.size!.height,
        },
        gap: AcmeTheme.of(context).space.s2,
        top: top,
        grab: row.globalToLocal(finger).dy,
        finger: finger,
        order: _ids,
      );
    });
    triggerAcmeHaptic(AcmeHaptic.selection);
    w.FocusManager.instance.addEarlyKeyEventHandler(_key);
    if (w.Scrollable.maybeOf(context, axis: w.Axis.vertical)
        case final scrollable?) {
      _scroller = w.EdgeDraggingAutoScroller(
        scrollable,
        onScrollViewScrolled: () {
          _follow();
          _scrollAtEdge();
        },
        velocityScalar: 20,
      );
    }
  }

  void _drag(w.Offset finger) {
    final lifted = _lifted;
    if (lifted == null || lifted.released) return;
    lifted.finger = finger;
    _follow();
    _scrollAtEdge();
  }

  void _scrollAtEdge() {
    final lifted = _lifted;
    if (!mounted || lifted == null || lifted.released) return;
    final row = _rows[lifted.id]!.currentContext!.size!;
    final column = _column.currentContext!.findRenderObject()! as RenderBox;
    _scroller?.startAutoScrollIfNecessary(
      column.localToGlobal(w.Offset(0, lifted.top)) & row,
    );
  }

  /// Puts the row under the finger, and the others where they are with it let go there.
  void _follow() {
    final lifted = _lifted;
    if (!mounted || lifted == null || lifted.released) return;
    final column = _column.currentContext!.findRenderObject()! as RenderBox;
    final free = [
      for (final item in widget.items)
        if (!item.disabled) item.id,
    ];
    setState(() {
      lifted.top = (column.globalToLocal(lifted.finger).dy - lifted.grab).clamp(
        0,
        column.size.height - lifted.heights[lifted.id]!,
      );
      final before = lifted.order;
      var least = double.infinity;
      for (var place = 0; place < free.length; place++) {
        final order = reordered(widget.items, lifted.id, place);
        final way = (lifted.topOf(lifted.id, order) - lifted.top).abs();
        if (way < least) {
          least = way;
          lifted.order = order;
        }
      }
      if (before.indexOf(lifted.id) != lifted.order.indexOf(lifted.id)) {
        triggerAcmeHaptic(AcmeHaptic.selection);
      }
    });
  }

  w.KeyEventResult _key(w.KeyEvent event) {
    if (event is! KeyDownEvent ||
        event.logicalKey != LogicalKeyboardKey.escape ||
        _lifted == null ||
        _lifted!.released) {
      return w.KeyEventResult.ignored;
    }
    _release(cancelled: true);
    return w.KeyEventResult.handled;
  }

  void _release({bool cancelled = false}) {
    final lifted = _lifted;
    if (lifted == null || lifted.released) return;
    w.FocusManager.instance.removeEarlyKeyEventHandler(_key);
    _scroller?.stopAutoScroll();
    lifted.released = true;
    final moved =
        !cancelled &&
        lifted.order.indexOf(lifted.id) != _ids.indexOf(lifted.id);
    _away.value = 1;
    if (moved) widget.onReorder?.call(lifted.order);
    if (!mounted) return;
    setState(() {});
    springTo(_away, 0, AcmeTheme.of(context)).whenComplete(() {
      if (mounted && _lifted == lifted) setState(_drop);
    });
  }

  void _step(SortableListItem item, int by) {
    final free = [
      for (final other in widget.items)
        if (!other.disabled) other.id,
    ];
    triggerAcmeHaptic(AcmeHaptic.selection);
    final row = _rows[item.id]!.currentState;
    final focused = row is _SortableRowState && row.hasFocus;
    widget.onReorder?.call(
      reordered(widget.items, item.id, free.indexOf(item.id) + by),
    );
    // At the end of the list the button that was pressed turns itself off.
    if (focused) {
      w.WidgetsBinding.instance.addPostFrameCallback((_) {
        if (row.mounted) row.keepFocus();
      });
    }
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final labels = Labels.of(context);
    final ids = _ids;
    _rows.removeWhere((id, _) => !ids.contains(id));
    final free = [
      for (final item in widget.items)
        if (!item.disabled) item.id,
    ];
    final lifted = _lifted;

    _SortableRow row(SortableListItem item, {w.Key? key, bool raised = false}) {
      final place = free.indexOf(item.id);
      final off = widget.disabled || item.disabled;
      return _SortableRow(
        key: key,
        item: item,
        off: off,
        raised: raised,
        upLabel: '${widget.moveUpLabel ?? labels.moveUp}, ${item.label}',
        downLabel: '${widget.moveDownLabel ?? labels.moveDown}, ${item.label}',
        onUp: off || place <= 0 ? null : () => _step(item, -1),
        onDown: off || place == free.length - 1 ? null : () => _step(item, 1),
        onLift: (finger) => _lift(item.id, finger),
        onDrag: _drag,
        onRelease: _release,
        onCancel: () => _release(cancelled: true),
      );
    }

    return w.Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.list,
      label: widget.label,
      child: w.Stack(
        clipBehavior: w.Clip.none,
        children: [
          w.Column(
            key: _column,
            mainAxisSize: w.MainAxisSize.min,
            crossAxisAlignment: w.CrossAxisAlignment.stretch,
            spacing: theme.space.s2,
            children: [
              for (final item in widget.items)
                w.Semantics(
                  key: w.ValueKey(item.id),
                  container: true,
                  explicitChildNodes: true,
                  role: SemanticsRole.listItem,
                  child: w.AnimatedContainer(
                    // The others make room. Let go, the list has the new order, and they are
                    // where they were.
                    duration: lifted == null || lifted.released
                        ? Duration.zero
                        : theme.duration(theme.motion.durationNormal),
                    curve: theme.motion.easingStandard,
                    transform: w.Matrix4.translationValues(
                      0,
                      lifted == null || lifted.released || lifted.id == item.id
                          ? 0
                          : lifted.topOf(item.id, lifted.order) -
                                lifted.topOf(item.id, ids),
                      0,
                    ),
                    child: w.Opacity(
                      // It is drawn over the others, below; this one has the finger.
                      opacity: lifted?.id == item.id ? 0 : 1,
                      child: row(
                        item,
                        key: _rows.putIfAbsent(item.id, w.GlobalKey.new),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          if (lifted != null)
            w.AnimatedBuilder(
              animation: _away,
              builder: (_, child) {
                final place = lifted.topOf(lifted.id, ids);
                return w.Positioned(
                  left: 0,
                  right: 0,
                  top: lifted.released
                      ? place + (lifted.top - place) * _away.value
                      : lifted.top,
                  child: child!,
                );
              },
              child: w.IgnorePointer(
                child: w.ExcludeFocus(
                  child: w.ExcludeSemantics(
                    child: row(
                      widget.items.firstWhere((item) => item.id == lifted.id),
                      raised: true,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _SortableRow extends w.StatefulWidget {
  const _SortableRow({
    super.key,
    required this.item,
    required this.off,
    required this.raised,
    required this.upLabel,
    required this.downLabel,
    required this.onUp,
    required this.onDown,
    required this.onLift,
    required this.onDrag,
    required this.onRelease,
    required this.onCancel,
  });
  final SortableListItem item;
  final bool off, raised;
  final String upLabel, downLabel;
  final w.VoidCallback? onUp, onDown;
  final w.ValueChanged<w.Offset> onLift, onDrag;
  final w.VoidCallback onRelease, onCancel;

  @override
  w.State<_SortableRow> createState() => _SortableRowState();
}

class _SortableRowState extends w.State<_SortableRow> {
  final _buttons = w.FocusNode(canRequestFocus: false, skipTraversal: true);

  bool get hasFocus => _buttons.hasFocus;

  /// Leaves the focus on the button that has it, or gives it to the one that still can.
  void keepFocus() {
    // One that has just been turned off still has it until the frame is over.
    final at = w.FocusManager.instance.primaryFocus;
    if (hasFocus && at != null && at.canRequestFocus) return;
    _buttons.traversalDescendants.firstOrNull?.requestFocus();
  }

  @override
  void dispose() {
    _buttons.dispose();
    super.dispose();
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), colors = theme.colors;
    final item = widget.item, off = widget.off;
    final handle = w.SizedBox.square(
      dimension: theme.sizes.targetMin,
      child: w.Center(
        child: Icon(
          IconName.gripVertical,
          size: IconSize.sm,
          color: off ? colors.textDisabled : colors.textSecondary,
        ),
      ),
    );
    return w.Container(
      padding: w.EdgeInsetsDirectional.only(
        end: theme.space.s3,
        top: theme.space.s1,
        bottom: theme.space.s1,
      ),
      decoration: w.BoxDecoration(
        color: colors.backgroundSurface,
        borderRadius: w.BorderRadius.circular(theme.radius.md),
        border: w.Border.all(
          color: colors.borderDefault,
          width: theme.border.widthThin,
        ),
        boxShadow: [if (widget.raised) theme.shadow.raised.toBoxShadow()],
      ),
      child: w.Row(
        children: [
          // Nothing for assistive technology, which has the buttons.
          w.ExcludeSemantics(
            child: off
                ? handle
                : w.MouseRegion(
                    cursor: SystemMouseCursors.grab,
                    child: w.Listener(
                      // Before the drag hears of it, which ends the same way as one let go.
                      onPointerCancel: (_) => widget.onCancel(),
                      child: w.GestureDetector(
                        behavior: w.HitTestBehavior.opaque,
                        dragStartBehavior: DragStartBehavior.down,
                        onVerticalDragStart: (drag) =>
                            widget.onLift(drag.globalPosition),
                        onVerticalDragUpdate: (drag) =>
                            widget.onDrag(drag.globalPosition),
                        onVerticalDragEnd: (_) => widget.onRelease(),
                        child: handle,
                      ),
                    ),
                  ),
          ),
          w.Expanded(
            child: w.Column(
              mainAxisSize: w.MainAxisSize.min,
              crossAxisAlignment: w.CrossAxisAlignment.start,
              children: [
                w.Text(
                  item.label,
                  style: theme.text(
                    theme.typography.body,
                    off ? colors.textDisabled : colors.textPrimary,
                  ),
                ),
                if (item.description case final description?)
                  w.Text(
                    description,
                    style: theme.text(
                      theme.typography.footnote,
                      off ? colors.textDisabled : colors.textSecondary,
                    ),
                  ),
              ],
            ),
          ),
          w.Focus(
            focusNode: _buttons,
            child: w.Row(
              mainAxisSize: w.MainAxisSize.min,
              children: [
                IconButton(
                  icon: IconName.chevronUp,
                  label: widget.upLabel,
                  disabled: widget.onUp == null,
                  onPressed: widget.onUp,
                  variant: ButtonVariant.ghost,
                  size: ControlSize.sm,
                ),
                IconButton(
                  icon: IconName.chevronDown,
                  label: widget.downLabel,
                  disabled: widget.onDown == null,
                  onPressed: widget.onDown,
                  variant: ButtonVariant.ghost,
                  size: ControlSize.sm,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
