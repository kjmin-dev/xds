import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Where a line may break inside a run of text without spaces: around each Chinese character and
/// Japanese syllable. A browser breaks there too.
final _breaks = RegExp(
  r'[ \t\r\n]+'
  r'|(?<=[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])'
  r'|(?=[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])',
);

/// How wide text is drawn, as a [Text] of [style] at this place in the tree draws it.
///
/// Laying a word out costs too much for every word of a long table, so the widest words are
/// found by the widths of their characters, each measured once, and only those are laid out.
class TextWidths {
  TextWidths(BuildContext context, TextStyle style)
    : _style = DefaultTextStyle.of(context).style
          .merge(style)
          .merge(
            MediaQuery.boldTextOf(context)
                ? const TextStyle(fontWeight: FontWeight.bold)
                : null,
          ),
      _scaler = MediaQuery.textScalerOf(context),
      _direction = Directionality.of(context),
      _locale = Localizations.maybeLocaleOf(context);

  final TextStyle _style;
  final TextScaler _scaler;
  final TextDirection _direction;
  final Locale? _locale;
  final _characters = <int, double>{};

  /// Whether both measure the same, so that what one measured holds for the other.
  bool sameAs(TextWidths other) =>
      _style == other._style &&
      _scaler == other._scaler &&
      _direction == other._direction &&
      _locale == other._locale;

  /// The width of [text] on one line, rounded up so that it fits in it.
  double line(String text) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: _style, locale: _locale),
      textDirection: _direction,
      textScaler: _scaler,
      maxLines: 1,
    )..layout();
    final width = painter.width;
    painter.dispose();
    return width.ceilToDouble();
  }

  /// The width of the widest word of [texts].
  double longestWord(Iterable<String> texts) {
    const candidates = 8;
    // The widest by their characters, the widest first.
    final widest = <(double, String)>[];
    for (final text in texts) {
      for (final word in text.split(_breaks)) {
        var width = 0.0;
        for (final rune in word.runes) {
          width += _characters[rune] ??= line(String.fromCharCode(rune));
        }
        if (width == 0 ||
            widest.length == candidates && width <= widest.last.$1) {
          continue;
        }
        if (widest.any((known) => known.$2 == word)) continue;
        final at = widest.indexWhere((known) => known.$1 < width);
        widest.insert(at < 0 ? widest.length : at, (width, word));
        if (widest.length > candidates) widest.removeLast();
      }
    }
    var longest = 0.0;
    for (final (estimate, word) in widest) {
      // Together, characters are no wider than they are apart.
      if (estimate <= longest) break;
      longest = math.max(longest, line(word));
    }
    return longest;
  }
}

/// Where a header lies along its row, from the leading edge of what the table shows.
typedef HeaderSpan = ({double start, double size});

/// Where the headers of these [widths] lie. [leading] is the width of the cells before them, and
/// [scrolled] how far the table is scrolled from its leading edge, where a [pinned] first column
/// stays.
List<HeaderSpan> headerSpans(
  List<double> widths, {
  required double leading,
  required double scrolled,
  required bool pinned,
}) {
  var next = leading;
  return [
    for (final (index, size) in widths.indexed)
      (
        start: (next += size) - size - (pinned && index == 0 ? 0 : scrolled),
        size: size,
      ),
  ];
}

/// The place a column has once its header is let go with the finger or the pointer at [at]: after
/// each of the others whose middle it is past.
int tableDropPlace(List<HeaderSpan> headers, int from, double at) => headers
    .indexed
    .where(
      (entry) => entry.$1 != from && at > entry.$2.start + entry.$2.size / 2,
    )
    .length;

/// How wide each column is in [available]: its share by [weights], but never less than its least
/// width in [least]. What a column takes beyond its share comes off the others'. Where even the
/// least widths do not fit, the columns are as wide as those, and wider together than
/// [available].
List<double> columnWidths(
  List<int> weights,
  List<double> least,
  double available,
) {
  final widths = [...least];
  final open = {for (var i = 0; i < weights.length; i++) i};
  var room = available;
  while (open.isNotEmpty) {
    final shares = open.fold(0, (sum, i) => sum + weights[i]);
    final narrow = [
      for (final i in open)
        if (room * weights[i] / shares < least[i]) i,
    ];
    if (narrow.isEmpty) {
      for (final i in open) {
        widths[i] = room * weights[i] / shares;
      }
      break;
    }
    for (final i in narrow) {
      room -= least[i];
      open.remove(i);
    }
  }
  return widths;
}

/// The cells of a row in two parts: [lead], the first column with what comes before it, and
/// [rest]. Where they are wider than the row, [offset] moves them sideways, and [stuck] keeps
/// [lead] in place over [rest] as they move. With [level] both are as high as the row.
class TableRowParts extends MultiChildRenderObjectWidget {
  TableRowParts({
    super.key,
    required this.leadWidth,
    required this.restWidth,
    required this.offset,
    required this.stuck,
    required this.background,
    this.level = false,
    required Widget lead,
    required Widget rest,
  }) : super(children: [lead, rest]);

  final double leadWidth, restWidth;

  /// How far the columns are scrolled, or null where they fit.
  final ViewportOffset? offset;
  final bool stuck;

  /// What a stuck [lead] covers the other cells with.
  final Color background;
  final bool level;

  @override
  RenderTableRowParts createRenderObject(BuildContext context) =>
      RenderTableRowParts(
        leadWidth: leadWidth,
        restWidth: restWidth,
        offset: offset,
        stuck: stuck,
        background: background,
        level: level,
        textDirection: Directionality.of(context),
      );

  @override
  void updateRenderObject(
    BuildContext context,
    RenderTableRowParts renderObject,
  ) {
    renderObject
      ..leadWidth = leadWidth
      ..restWidth = restWidth
      ..offset = offset
      ..stuck = stuck
      ..background = background
      ..level = level
      ..textDirection = Directionality.of(context);
  }
}

class _PartData extends ContainerBoxParentData<RenderBox> {}

class RenderTableRowParts extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _PartData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _PartData> {
  RenderTableRowParts({
    required this._leadWidth,
    required this._restWidth,
    required this._offset,
    required this._stuck,
    required this._background,
    required this._level,
    required this._textDirection,
  });

  double _leadWidth;
  set leadWidth(double value) {
    if (_leadWidth == value) return;
    _leadWidth = value;
    markNeedsLayout();
  }

  double _restWidth;
  set restWidth(double value) {
    if (_restWidth == value) return;
    _restWidth = value;
    markNeedsLayout();
  }

  ViewportOffset? _offset;
  set offset(ViewportOffset? value) {
    if (_offset == value) return;
    if (attached) _offset?.removeListener(_moved);
    _offset = value;
    if (attached) _offset?.addListener(_moved);
    _moved();
  }

  bool _stuck;
  set stuck(bool value) {
    if (_stuck == value) return;
    _stuck = value;
    _moved();
  }

  Color _background;
  set background(Color value) {
    if (_background == value) return;
    _background = value;
    markNeedsPaint();
  }

  bool _level;
  set level(bool value) {
    if (_level == value) return;
    _level = value;
    markNeedsLayout();
  }

  TextDirection _textDirection;
  set textDirection(TextDirection value) {
    if (_textDirection == value) return;
    _textDirection = value;
    _moved();
  }

  void _moved() {
    markNeedsPaint();
    markNeedsSemanticsUpdate();
  }

  RenderBox get _lead => firstChild!;
  RenderBox get _rest => lastChild!;

  bool get _covers => _stuck && _offset != null;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _offset?.addListener(_moved);
  }

  @override
  void detach() {
    _offset?.removeListener(_moved);
    super.detach();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _PartData) child.parentData = _PartData();
  }

  /// How high both parts are, where each is not as high as its own cells.
  double? get _height => _level
      ? math.max(
          _lead.getMaxIntrinsicHeight(_leadWidth),
          _rest.getMaxIntrinsicHeight(_restWidth),
        )
      : null;

  @override
  void performLayout() {
    final height = _height;
    _lead.layout(
      BoxConstraints.tightFor(width: _leadWidth, height: height),
      parentUsesSize: true,
    );
    _rest.layout(
      BoxConstraints.tightFor(width: _restWidth, height: height),
      parentUsesSize: true,
    );
    size = constraints.constrain(
      Size(
        constraints.hasBoundedWidth
            ? constraints.maxWidth
            : _leadWidth + _restWidth,
        math.max(_lead.size.height, _rest.size.height),
      ),
    );
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.constrain(
    Size(
      constraints.hasBoundedWidth
          ? constraints.maxWidth
          : _leadWidth + _restWidth,
      _height ??
          math.max(
            _lead
                .getDryLayout(BoxConstraints.tightFor(width: _leadWidth))
                .height,
            _rest
                .getDryLayout(BoxConstraints.tightFor(width: _restWidth))
                .height,
          ),
    ),
  );

  /// Where a part is drawn, which follows the scroll without a layout.
  Offset _placeOf(RenderBox part) {
    final scrolled = _offset?.pixels ?? 0;
    final fromStart = identical(part, _lead)
        ? _covers
              ? math.max(scrolled, 0.0) - scrolled
              : -scrolled
        : _leadWidth - scrolled;
    return Offset(switch (_textDirection) {
      TextDirection.ltr => fromStart,
      TextDirection.rtl => size.width - fromStart - part.size.width,
    }, (size.height - part.size.height) / 2);
  }

  Rect get _leadArea =>
      Rect.fromLTWH(_placeOf(_lead).dx, 0, _leadWidth, size.height);

  void _paintParts(PaintingContext context, Offset offset) {
    context.paintChild(_rest, offset + _placeOf(_rest));
    if (_covers) {
      context.canvas.drawRect(
        _leadArea.shift(offset),
        Paint()..color = _background,
      );
    }
    context.paintChild(_lead, offset + _placeOf(_lead));
  }

  final _clip = LayerHandle<ClipRectLayer>();

  @override
  void dispose() {
    _clip.layer = null;
    super.dispose();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    if (_offset == null) {
      _clip.layer = null;
      _paintParts(context, offset);
    } else {
      _clip.layer = context.pushClipRect(
        needsCompositing,
        offset,
        Offset.zero & size,
        _paintParts,
        oldLayer: _clip.layer,
      );
    }
  }

  @override
  Rect? describeApproximatePaintClip(RenderObject child) =>
      _offset == null ? null : Offset.zero & size;

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    final place = _placeOf(child);
    transform.translateByDouble(place.dx, place.dy, 0, 1);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    bool hits(RenderBox part) => result.addWithPaintOffset(
      offset: _placeOf(part),
      position: position,
      hitTest: (result, position) => part.hitTest(result, position: position),
    );
    if (hits(_lead)) return true;
    // What a stuck column covers takes no press through it.
    if (_covers && _leadArea.contains(position)) return false;
    return hits(_rest);
  }
}

/// Tells [offset] how far the columns under it scroll sideways, and scrolls to a part of a row
/// that takes the focus. The rows place themselves by [offset]: so what is as wide as the table
/// (the name of a group, the details of a row) stays where it is.
class SidewaysView extends SingleChildRenderObjectWidget {
  const SidewaysView({
    super.key,
    required this.offset,
    required this.contentWidth,
    required this.stuckWidth,
    super.child,
  });

  final ViewportOffset offset;
  final double contentWidth;

  /// How much of the view a stuck first column covers.
  final double stuckWidth;

  @override
  RenderSidewaysView createRenderObject(BuildContext context) =>
      RenderSidewaysView(
        offset: offset,
        contentWidth: contentWidth,
        stuckWidth: stuckWidth,
        textDirection: Directionality.of(context),
      );

  @override
  void updateRenderObject(
    BuildContext context,
    RenderSidewaysView renderObject,
  ) {
    renderObject
      ..offset = offset
      ..contentWidth = contentWidth
      ..stuckWidth = stuckWidth
      ..textDirection = Directionality.of(context);
  }
}

class RenderSidewaysView extends RenderProxyBox
    implements RenderAbstractViewport {
  RenderSidewaysView({
    required this._offset,
    required this._contentWidth,
    required this.stuckWidth,
    required this.textDirection,
  });

  ViewportOffset _offset;
  set offset(ViewportOffset value) {
    if (_offset == value) return;
    _offset = value;
    markNeedsLayout();
  }

  double _contentWidth;
  set contentWidth(double value) {
    if (_contentWidth == value) return;
    _contentWidth = value;
    markNeedsLayout();
  }

  double stuckWidth;
  TextDirection textDirection;

  @override
  void performLayout() {
    super.performLayout();
    final most = math.max(0.0, _contentWidth - size.width);
    if (_offset.hasPixels && _offset.pixels > most) {
      _offset.correctBy(most - _offset.pixels);
    }
    _offset
      ..applyViewportDimension(size.width)
      ..applyContentDimensions(0, most);
  }

  bool _isStuck(RenderObject target) {
    var node = target;
    while (node != this) {
      final parent = node.parent!;
      if (parent is RenderTableRowParts) {
        return parent._covers && node == parent._lead;
      }
      node = parent;
    }
    return false;
  }

  @override
  RevealedOffset getOffsetToReveal(
    RenderObject target,
    double alignment, {
    Rect? rect,
    Axis? axis,
  }) {
    rect ??= target.paintBounds;
    if (target is! RenderBox) {
      return RevealedOffset(offset: _offset.pixels, rect: rect);
    }
    final bounds = MatrixUtils.transformRect(target.getTransformTo(this), rect);
    final start = switch (textDirection) {
      TextDirection.ltr => bounds.left,
      TextDirection.rtl => size.width - bounds.right,
    };
    // The stuck column is in view wherever the others are.
    final offset = _isStuck(target)
        ? _offset.pixels
        : _offset.pixels +
              start -
              stuckWidth -
              (size.width - stuckWidth - bounds.width) * alignment;
    final moved = _offset.pixels - offset;
    return RevealedOffset(
      offset: offset,
      rect: bounds.translate(
        textDirection == TextDirection.ltr ? moved : -moved,
        0,
      ),
    );
  }

  @override
  void showOnScreen({
    RenderObject? descendant,
    Rect? rect,
    Duration duration = Duration.zero,
    Curve curve = Curves.ease,
  }) {
    if (!_offset.allowImplicitScrolling) {
      return super.showOnScreen(
        descendant: descendant,
        rect: rect,
        duration: duration,
        curve: curve,
      );
    }
    super.showOnScreen(
      rect: RenderViewportBase.showInViewport(
        descendant: descendant,
        viewport: this,
        offset: _offset,
        rect: rect,
        duration: duration,
        curve: curve,
      ),
      duration: duration,
      curve: curve,
    );
  }
}

/// [header] over [body]. While [scrollable] scrolls the two, the header stays at the top of the
/// view, until the end of the body takes it along.
class StickyHeader extends MultiChildRenderObjectWidget {
  StickyHeader({
    super.key,
    required this.scrollable,
    required Widget header,
    required Widget body,
  }) : super(children: [header, body]);

  /// What the header stays in, or null for a header that goes with the body.
  final ScrollableState? scrollable;

  @override
  RenderStickyHeader createRenderObject(BuildContext context) =>
      RenderStickyHeader(scrollable);

  @override
  void updateRenderObject(
    BuildContext context,
    RenderStickyHeader renderObject,
  ) {
    renderObject.update(scrollable);
  }
}

class RenderStickyHeader extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _PartData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _PartData> {
  RenderStickyHeader(this._scrollable) : _position = _scrollable?.position;

  ScrollableState? _scrollable;
  ScrollPosition? _position;

  void update(ScrollableState? scrollable) {
    _scrollable = scrollable;
    final position = scrollable?.position;
    if (_position == position) return;
    if (attached) _position?.removeListener(_moved);
    _position = position;
    if (attached) _position?.addListener(_moved);
    _moved();
  }

  void _moved() {
    markNeedsPaint();
    markNeedsSemanticsUpdate();
  }

  RenderBox get _header => firstChild!;
  RenderBox get _body => lastChild!;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _position?.addListener(_moved);
  }

  @override
  void detach() {
    _position?.removeListener(_moved);
    super.detach();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _PartData) child.parentData = _PartData();
  }

  @override
  void performLayout() {
    final inner = BoxConstraints(
      minWidth: constraints.minWidth,
      maxWidth: constraints.maxWidth,
    );
    _header.layout(inner, parentUsesSize: true);
    _body.layout(inner, parentUsesSize: true);
    size = constraints.constrain(
      Size(
        math.max(_header.size.width, _body.size.width),
        _header.size.height + _body.size.height,
      ),
    );
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final inner = BoxConstraints(
      minWidth: constraints.minWidth,
      maxWidth: constraints.maxWidth,
    );
    final header = _header.getDryLayout(inner),
        body = _body.getDryLayout(inner);
    return constraints.constrain(
      Size(math.max(header.width, body.width), header.height + body.height),
    );
  }

  /// How far the header is from its place, so that it is in view. It is read while the frame is
  /// painted, when the scroll of that frame is laid out, so the header never trails by a frame.
  double get _shift {
    final scrollable = _scrollable;
    if (scrollable == null || !scrollable.mounted) return 0;
    final view = scrollable.context.findRenderObject();
    if (view is! RenderBox || !view.hasSize) return 0;
    RenderSliver? sliver;
    RenderObject? node = this;
    while (node != null && node != view) {
      if (node is RenderSliver && node.parent is RenderViewportBase) {
        sliver = node;
      }
      node = node.parent;
    }
    if (node == null) return 0;
    double topOf(RenderObject object) =>
        MatrixUtils.transformPoint(object.getTransformTo(view), Offset.zero).dy;
    // Under the status bar, where the page scrolls behind it.
    final padding = scrollable.context
        .getInheritedWidgetOfExactType<MediaQuery>()
        ?.data
        .padding
        .top;
    var top = math.max(
      0.0,
      (padding ?? 0) - view.localToGlobal(Offset.zero).dy,
    );
    // And under what the page keeps at its top itself, such as an app bar.
    if (sliver != null &&
        sliver.constraints.overlap > 0 &&
        sliver.constraints.axisDirection == AxisDirection.down) {
      top = math.max(top, topOf(sliver) + sliver.constraints.overlap);
    }
    return (top - topOf(this)).clamp(0.0, _body.size.height);
  }

  Offset _placeOf(RenderBox child) =>
      Offset(0, identical(child, _header) ? _shift : _header.size.height);

  @override
  void paint(PaintingContext context, Offset offset) {
    context.paintChild(_body, offset + _placeOf(_body));
    context.paintChild(_header, offset + _placeOf(_header));
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    final place = _placeOf(child);
    transform.translateByDouble(place.dx, place.dy, 0, 1);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    for (final child in [_header, _body]) {
      final place = _placeOf(child);
      if ((place & child.size).contains(position)) {
        return result.addWithPaintOffset(
          offset: place,
          position: position,
          hitTest: (result, position) =>
              child.hitTest(result, position: position),
        );
      }
    }
    return false;
  }
}
