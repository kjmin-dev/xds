import 'package:flutter/foundation.dart' show precisionErrorTolerance;
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart' hide Icon;

import 'arrival.dart';
import 'button.dart';
import 'indicators.dart';
import 'labels.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Scrollable feed for agent and user messages. While the reader is at the bottom, new and growing
/// messages keep the end in view; scrolling up lets go of it at once, and what arrives then does
/// not move what is being read. A control then leads back to the newest message.
///
/// A short feed is its [child]. A long one gives [count], [renderItem] and [itemKey], and builds
/// only the messages near those in view: [itemKey] names a message, so the feed knows it again
/// when others come before or after it.
///
/// The feed scrolls by itself, in the height its parent gives it and never more than the screen's.
class Conversation extends StatefulWidget {
  const Conversation({
    super.key,
    required this.label,
    this.empty,
    this.streaming = false,
    this.atBottom,
    this.jumpToLatestLabel,
    this.onJumpToLatest,
    this.onAtBottomChanged,
    this.child,
    this.count,
    this.itemKey,
    this.renderItem,
  }) : assert(
         (count == null) == (renderItem == null),
         'A long feed needs both count and renderItem.',
       );

  final String label;
  final String? empty;
  final bool streaming;

  /// Whether the feed follows the newest message. Without one, it does while the reader is at the
  /// bottom.
  final bool? atBottom;

  /// Names the control that leads to the newest message: the `jumpToLatest` of the closest
  /// [Labels] unless set.
  final String? jumpToLatestLabel;
  final VoidCallback? onJumpToLatest;

  /// Called with whether the feed is scrolled to its bottom, each time that changes, whatever
  /// [atBottom] says.
  final ValueChanged<bool>? onAtBottomChanged;
  final Widget? child;
  final int? count;
  final String Function(int index)? itemKey;
  final Widget Function(int index)? renderItem;

  @override
  State<Conversation> createState() => _ConversationState();
}

class _ConversationState extends State<Conversation> implements _Reader {
  final _controller = ScrollController();
  final _feed = FocusNode(debugLabel: 'Conversation');
  final _jump = FocusNode(canRequestFocus: false, skipTraversal: true);

  /// What the scroll said last.
  bool _atEnd = true;
  bool _jumping = false, _focused = false;

  /// Whether the reader has the feed in front of them, and the message that came into it last.
  bool _shown = false;
  String? _arrived;

  /// A list laid out from its end again, in place of one far from it.
  int _epoch = 0;

  bool get _long => widget.renderItem != null;
  int get _count => widget.count ?? 0;

  String _keyOf(int index) => widget.itemKey?.call(index) ?? '$index';

  /// The feed is laid out from its end, so the end is at offset 0.
  bool get _scrolledToEnd =>
      hasNewest && (!_controller.hasClients || _controller.position.pixels < 1);

  @override
  bool hasNewest = true;

  @override
  bool get holdsPlace => !_jumping && !(widget.atBottom ?? _scrolledToEnd);

  @override
  double get astray =>
      widget.atBottom == true && !_jumping && _controller.hasClients
      ? _controller.position.pixels
      : 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _shown = true);
  }

  @override
  void didUpdateWidget(Conversation old) {
    super.didUpdateWidget(old);
    if (_long && _count > 0) {
      final newest = _keyOf(_count - 1);
      final before = old.count ?? 0;
      if (before == 0 ||
          (old.itemKey?.call(before - 1) ?? '${before - 1}') != newest) {
        _arrived = newest;
      }
    }
    if (widget.atBottom == true && old.atBottom != true) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && !_scrolledToEnd) _goToEnd();
      });
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    _feed.dispose();
    _jump.dispose();
    super.dispose();
  }

  bool _scrolled(int depth) {
    if (depth > 0) return false;
    if (_scrolledToEnd != _atEnd) {
      setState(() => _atEnd = _scrolledToEnd);
      widget.onAtBottomChanged?.call(_atEnd);
    }
    return false;
  }

  void _goToEnd() {
    final position = _controller.position;
    if (_long &&
        (!hasNewest || position.pixels > 2 * position.viewportDimension)) {
      // Scrolling there would build every message on the way.
      setState(() => _epoch++);
      hasNewest = true;
    }
    _controller.jumpTo(0);
  }

  void _jumpToLatest() {
    widget.onJumpToLatest?.call();
    if (!_controller.hasClients) return;
    // The control goes away with the focus the keyboard gave it.
    if (_jump.hasFocus) _feed.requestFocus();
    final theme = AcmeTheme.of(context);
    final position = _controller.position;
    final duration = theme.duration(theme.motion.durationSlow);
    if (duration == Duration.zero ||
        position.pixels > 2 * position.viewportDimension) {
      _goToEnd();
      return;
    }
    setState(() => _jumping = true);
    _controller
        .animateTo(0, duration: duration, curve: theme.motion.easingStandard)
        .whenComplete(() {
          if (!mounted) return;
          setState(() => _jumping = false);
        });
  }

  SliverChildDelegate _messages(AcmeThemeData theme) {
    // Row 0 is the newest. What shows that more is coming is a row under it.
    final busy = widget.streaming ? 1 : 0;
    final length = busy + (_long ? _count : 1);
    int indexOf(int row) => length - 1 - row;
    Key keyOf(int row) => row < busy
        ? const ValueKey('streaming')
        : ValueKey(('message', _long ? _keyOf(indexOf(row)) : ''));
    late final rows = {for (var row = 0; row < length; row++) keyOf(row): row};
    return SliverChildBuilderDelegate(
      (_, row) {
        final Widget message;
        if (row < busy) {
          message = const Align(
            alignment: AlignmentDirectional.centerStart,
            child: Spinner(size: ControlSize.sm),
          );
        } else if (_long) {
          final key = _keyOf(indexOf(row));
          message = Arrival(
            isNew: () => _shown && key == _arrived,
            child: widget.renderItem!(indexOf(row)),
          );
        } else {
          message = Arrival(isNew: () => _shown, child: widget.child!);
        }
        return Padding(
          key: keyOf(row),
          // Under each but the last, so that one coming after or before a message leaves what is
          // above its lower edge where it is.
          padding: EdgeInsets.only(bottom: row == 0 ? 0 : theme.space.s3),
          child: message,
        );
      },
      childCount: length,
      findChildIndexCallback: (key) => rows[key],
      semanticIndexCallback: (_, row) => indexOf(row),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final corner = BorderRadius.circular(theme.radius.md);
    final hasMessages = _long ? _count > 0 : widget.child != null;
    final follows = _jumping || (widget.atBottom ?? _atEnd);

    return Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.region,
      label: widget.label,
      child: Container(
        constraints: BoxConstraints(maxHeight: MediaQuery.heightOf(context)),
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: c.backgroundBase,
          borderRadius: corner,
        ),
        foregroundDecoration: BoxDecoration(
          borderRadius: corner,
          border: Border.all(
            color: _focused ? c.borderFocus : c.borderDefault,
            width: _focused ? theme.focus.width : theme.border.widthThin,
          ),
        ),
        child: Stack(
          alignment: Alignment.topCenter,
          children: [
            if (hasMessages || widget.streaming)
              NotificationListener<ScrollMetricsNotification>(
                onNotification: (notice) => _scrolled(notice.depth),
                child: NotificationListener<ScrollNotification>(
                  onNotification: (notice) => _scrolled(notice.depth),
                  child: Scrollable(
                    controller: _controller,
                    axisDirection: AxisDirection.up,
                    semanticChildCount: _long ? _count : null,
                    // Inside the scrollable, so that the page keys scroll it.
                    viewportBuilder: (_, offset) => FocusableActionDetector(
                      focusNode: _feed,
                      onShowFocusHighlight: (on) =>
                          setState(() => _focused = on),
                      child: ShrinkWrappingViewport(
                        axisDirection: AxisDirection.up,
                        offset: offset,
                        slivers: [
                          SliverPadding(
                            padding: EdgeInsets.all(theme.space.s4),
                            sliver: _Messages(
                              key: ValueKey(_epoch),
                              reader: this,
                              delegate: _messages(theme),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              )
            else if (widget.empty case final empty? when empty.isNotEmpty)
              Padding(
                padding: EdgeInsets.symmetric(
                  horizontal: theme.space.s4,
                  vertical: theme.space.s10,
                ),
                child: Text(
                  empty,
                  textAlign: TextAlign.center,
                  style: theme.text(theme.typography.body, c.textSecondary),
                ),
              ),
            if (!follows)
              PositionedDirectional(
                start: 0,
                end: 0,
                bottom: theme.space.s3,
                child: Center(
                  child: Focus(
                    focusNode: _jump,
                    child: Button(
                      label: widget.jumpToLatestLabel ?? labels.jumpToLatest,
                      onPressed: _jumpToLatest,
                      variant: ButtonVariant.secondary,
                      size: ControlSize.sm,
                      iconStart: IconName.arrowDown,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// What the list asks the feed it is in, during the layout: the same frame may have a new message
/// and the scroll that let go of the end.
abstract interface class _Reader {
  /// Whether the reader's place is kept as messages come and grow.
  bool get holdsPlace;

  /// How far the feed is scrolled from the end it follows, and goes back when a message comes or
  /// grows.
  double get astray;

  /// Whether the newest message is laid out. Without it, offset 0 is not the end yet.
  set hasNewest(bool value);
}

class _Messages extends SliverMultiBoxAdaptorWidget {
  const _Messages({super.key, required this.reader, required super.delegate});
  final _Reader reader;

  @override
  SliverMultiBoxAdaptorElement createElement() =>
      SliverMultiBoxAdaptorElement(this, replaceMovedChildren: true);

  @override
  _RenderMessages createRenderObject(BuildContext context) => _RenderMessages(
    childManager: context as SliverMultiBoxAdaptorElement,
    reader: reader,
  );

  @override
  void updateRenderObject(BuildContext context, _RenderMessages renderObject) =>
      renderObject.reader = reader;
}

/// A list laid out from its end up, which keeps the message at the top of the view where it is
/// when those under it grow or more come.
///
/// The framework's list keeps offsets, not what is at them. Offsets count from the end of the
/// feed here, so each change under the reader's place would move it by as much.
class _RenderMessages extends RenderSliverList {
  _RenderMessages({required super.childManager, required this.reader});

  _Reader reader;

  /// The message at the top of the view in the last layout, its place in the list, and the offset
  /// of its upper edge.
  RenderBox? _read;
  int _index = 0;
  double _edge = 0;

  @override
  void performLayout() {
    final astray = reader.astray;
    if (astray > 0 || reader.holdsPlace) {
      final correction = _keepPlace(astray);
      if (correction != 0) {
        geometry = SliverGeometry(scrollOffsetCorrection: correction);
        return;
      }
    }
    super.performLayout();
    if (geometry!.scrollOffsetCorrection case final correction?) {
      _edge += correction;
      return;
    }
    reader.hasNewest = firstChild == null || indexOf(firstChild!) == 0;
    _read = null;
    final top = constraints.scrollOffset + constraints.viewportMainAxisExtent;
    for (
      var child = firstChild;
      child != null && childScrollOffset(child)! < top;
      child = childAfter(child)
    ) {
      _read = child;
      _index = indexOf(child);
      _edge = childScrollOffset(child)! + paintExtentOf(child);
    }
  }

  void _place(RenderBox child, double offset) =>
      (child.parentData! as SliverMultiBoxAdaptorParentData).layoutOffset =
          offset;

  /// Gives the messages under the reader's place offsets that leave it where it was, and returns
  /// how far the scroll has to move for that: all the way back when it is [astray].
  double _keepPlace(double astray) {
    final read = _read;
    if (read == null ||
        read.parent != this ||
        (read.parentData! as SliverMultiBoxAdaptorParentData).keptAlive) {
      return 0;
    }
    // Many messages at once leave a gap in what is built between the newest and this one.
    var gap = 0, passed = 0;
    for (var child = firstChild!; child != read; child = childAfter(child)!) {
      passed++;
      if (indexOf(childAfter(child)!) != indexOf(child) + 1) gap = passed;
    }
    collectGarbage(gap, 0);
    final box = constraints.asBoxConstraints();
    var under = 0.0;
    for (var child = firstChild!; ; child = childAfter(child)!) {
      child.layout(box, parentUsesSize: true);
      under += paintExtentOf(child);
      if (child == read) break;
    }
    final free = _edge - under;
    final start = indexOf(firstChild!) == 0 || free < 0 ? 0.0 : free;
    final moved = (start - free).abs() > precisionErrorTolerance;
    if (astray > 0 && (moved || indexOf(read) != _index)) {
      if (indexOf(firstChild!) == 1) {
        insertAndLayoutLeadingChild(box, parentUsesSize: true);
      } else if (indexOf(firstChild!) > 1) {
        // Built from the newest again, not every message on the way there.
        collectGarbage(childCount, 0);
      }
      if (firstChild != null) _place(firstChild!, 0);
      _read = null;
      return -astray;
    }
    _place(firstChild!, start);
    if (!moved) return 0;
    // The end of the feed cannot go above the bottom of the view.
    final correction = (start - free).clamp(
      -constraints.scrollOffset,
      double.infinity,
    );
    _edge += correction;
    return correction;
  }
}
