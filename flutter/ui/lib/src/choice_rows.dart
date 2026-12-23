import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// From how many rows on a list builds only those near its view.
const lazyRowsFrom = 50;

/// The rows of a list opened with a pointer, as tall as they are up to [maxHeight], with
/// [ChoiceRowsState.reveal] to bring any of them into view.
///
/// From [lazyRowsFrom] rows on it builds only those near the view. The rows are of different
/// heights that nothing knows before they are laid out, so the list cannot scroll to the offset
/// of a row far away, and laying out every row on the way there would cost what building lazily
/// saves. It is laid out from that row instead, those above it growing upwards.
class ChoiceRows extends StatefulWidget {
  const ChoiceRows({
    super.key,
    required this.itemCount,
    required this.itemBuilder,
    required this.minExtent,
    required this.maxHeight,
    this.initial = 0,
    this.onBuilt,
    this.onGone,
  });

  final int itemCount;
  final Widget Function(int index) itemBuilder;

  /// The least height the row can have, from which the list knows that rows fill the view.
  final double Function(int index) minExtent;
  final double maxHeight;

  /// The row at the top when the list appears, as far as the rows under it fill the view.
  final int initial;

  /// Called when a row has been laid out, and when one goes out of the tree.
  final ValueChanged<int>? onBuilt, onGone;

  @override
  State<ChoiceRows> createState() => ChoiceRowsState();
}

class ChoiceRowsState extends State<ChoiceRows> {
  final _controller = ScrollController(keepScrollOffset: false);
  final _rows = <int, BuildContext>{};
  late bool _lazy;

  /// The row the scroll offset counts from. Its top is at the top of the view at offset 0, or at
  /// the bottom of it when [_fromEnd].
  int _base = 0;
  bool _fromEnd = false;

  /// Whether the list has a new base and the rows in the tree are still those around the last.
  bool _placing = false;

  @override
  void initState() {
    super.initState();
    _lazy = _needsLazy;
    if (_lazy) {
      _place(widget.initial);
    } else if (widget.initial > 0) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_rows[widget.initial]?.findRenderObject() case final row?) {
          _controller.position.ensureVisible(row);
        }
      });
    }
  }

  @override
  void didUpdateWidget(ChoiceRows oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.itemCount == widget.itemCount &&
        oldWidget.maxHeight == widget.maxHeight) {
      return;
    }
    _lazy = _needsLazy;
    final holds =
        _base <= widget.itemCount &&
        (_fromEnd
            ? _fill(0, _base)
            : _base == 0 || _fill(_base, widget.itemCount));
    if (_lazy && !holds) {
      _place(math.min(widget.initial, widget.itemCount - 1));
      _controller.position.correctPixels(0);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  /// Rows of less than two views are built at once: that is about what a lazy list builds, and
  /// from two on, the rows on one side of any row are sure to fill the view.
  bool get _needsLazy =>
      widget.itemCount >= lazyRowsFrom && _fill(0, widget.itemCount, views: 2);

  bool _fill(int from, int to, {int views = 1}) {
    var left = widget.maxHeight * views;
    for (var i = from; i < to && left > 0; i++) {
      left -= widget.minExtent(i);
    }
    return left <= 0;
  }

  /// Counts from the row at [index], at the top of the view or, [atEnd], at the bottom of it. The
  /// edge is the other one where too few rows are left to fill the view.
  void _place(int index, {bool atEnd = false}) {
    _fromEnd = atEnd ? _fill(0, index + 1) : !_fill(index, widget.itemCount);
    _base = _fromEnd ? index + 1 : index;
  }

  /// Scrolls no further than it takes to have the row at [index] in view. Returns whether the row
  /// is in the tree now; if not, [ChoiceRows.onBuilt] tells when it is.
  bool reveal(int index) {
    if (!_placing) {
      if (_rows[index]?.findRenderObject() case final row?) {
        for (final edge in const [
          ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
          ScrollPositionAlignmentPolicy.keepVisibleAtStart,
        ]) {
          _controller.position.ensureVisible(row, alignmentPolicy: edge);
        }
        return true;
      }
    }
    if (!_lazy) return false;
    final from = _placing || _rows.isEmpty ? _base : _rows.keys.first;
    setState(() {
      _place(index, atEnd: index > from);
      _placing = true;
    });
    _controller.jumpTo(0);
    WidgetsBinding.instance.addPostFrameCallback((_) => _placing = false);
    return false;
  }

  Widget _row(int index) =>
      _Row(list: this, index: index, child: widget.itemBuilder(index));

  @override
  Widget build(BuildContext context) {
    if (!_lazy) {
      return SingleChildScrollView(
        controller: _controller,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [for (var i = 0; i < widget.itemCount; i++) _row(i)],
        ),
      );
    }
    // The base is a part of the keys, so that an element never turns into another row.
    final base = _base, center = ValueKey(('from', base));
    return _RowsView(
      controller: _controller,
      center: center,
      anchor: _fromEnd ? 1 : 0,
      semanticChildCount: widget.itemCount,
      slivers: [
        SliverList(
          key: ValueKey(('above', base)),
          delegate: SliverChildBuilderDelegate(
            (_, i) => _row(base - 1 - i),
            childCount: base,
            addAutomaticKeepAlives: false,
            semanticIndexCallback: (_, i) => base - 1 - i,
          ),
        ),
        SliverList(
          key: center,
          delegate: SliverChildBuilderDelegate(
            (_, i) => _row(base + i),
            childCount: widget.itemCount - base,
            addAutomaticKeepAlives: false,
            semanticIndexOffset: base,
          ),
        ),
      ],
    );
  }
}

/// Tells the list which of its rows are in the tree.
class _Row extends StatefulWidget {
  const _Row({required this.list, required this.index, required this.child});
  final ChoiceRowsState list;
  final int index;
  final Widget child;
  @override
  State<_Row> createState() => _RowState();
}

class _RowState extends State<_Row> {
  @override
  void initState() {
    super.initState();
    widget.list._rows[widget.index] = context;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.list.widget.onBuilt?.call(widget.index);
    });
  }

  @override
  void deactivate() {
    final rows = widget.list._rows;
    if (rows[widget.index] == context) {
      rows.remove(widget.index);
      widget.list.widget.onGone?.call(widget.index);
    }
    super.deactivate();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

class _RowsView extends CustomScrollView {
  const _RowsView({
    required super.controller,
    required super.center,
    required super.anchor,
    required super.semanticChildCount,
    required super.slivers,
  });

  @override
  Widget buildViewport(
    BuildContext context,
    ViewportOffset offset,
    AxisDirection axisDirection,
    List<Widget> slivers,
  ) => _RowsViewport(
    axisDirection: axisDirection,
    offset: offset,
    center: center,
    anchor: anchor,
    slivers: slivers,
  );
}

class _RowsViewport extends Viewport {
  _RowsViewport({
    required super.axisDirection,
    required super.offset,
    required super.center,
    required super.anchor,
    required super.slivers,
  });

  @override
  RenderViewport createRenderObject(BuildContext context) =>
      _RenderRowsViewport(
        axisDirection: axisDirection,
        crossAxisDirection: Viewport.getDefaultCrossAxisDirection(
          context,
          axisDirection,
        ),
        anchor: anchor,
        offset: offset,
      );
}

/// The framework's viewport leaves its anchor out of the offset that reveals a child, so that the
/// keys, Tab and a screen reader would all scroll past the rows of a list laid out from its end.
class _RenderRowsViewport extends RenderViewport {
  _RenderRowsViewport({
    required super.axisDirection,
    required super.crossAxisDirection,
    required super.anchor,
    required super.offset,
  });

  @override
  RevealedOffset getOffsetToReveal(
    RenderObject target,
    double alignment, {
    Rect? rect,
    Axis? axis,
  }) {
    final revealed = super.getOffsetToReveal(
      target,
      alignment,
      rect: rect,
      axis: axis,
    );
    final missing = size.height * anchor;
    return RevealedOffset(
      offset: revealed.offset + missing,
      rect: revealed.rect.translate(0, -missing),
    );
  }
}
