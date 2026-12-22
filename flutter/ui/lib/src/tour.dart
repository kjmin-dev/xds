import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:flutter/rendering.dart' show RenderBox;
import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'haptics.dart';
import 'labels.dart';
import 'modals.dart';
import 'theme.dart';

/// One coachmark step in a [Tour].
@w.immutable
final class TourStep {
  const TourStep({
    required this.id,
    required this.title,
    required this.description,
    this.target,
  });

  final String id;
  final String title;
  final String description;

  /// The name of the [TourTarget] the step is about. Without one, or while none on the screen has
  /// the name, the card is in the middle.
  final String? target;
}

/// Names a part of the screen a [TourStep] can point at.
class TourTarget extends w.StatefulWidget {
  const TourTarget({super.key, required this.name, required this.child});

  final String name;
  final w.Widget child;

  @override
  w.State<TourTarget> createState() => _TourTargetState();
}

class _TourTargetState extends w.State<TourTarget> {
  /// Those on every screen: a tour is drawn above the screens, and finds its targets by name.
  static final _all = <_TourTargetState>[];

  /// The last one of the name to have come, where a screen under this one has it too.
  static _TourTargetState? find(String? name) =>
      _all.where((target) => target.widget.name == name).lastOrNull;

  @override
  void initState() {
    super.initState();
    _all.add(this);
  }

  @override
  void dispose() {
    _all.remove(this);
    super.dispose();
  }

  /// Where it is on the screen, unless it is not laid out.
  w.Rect? get box {
    final render = context.findRenderObject();
    if (render is! RenderBox || !render.attached || !render.hasSize) {
      return null;
    }
    return render.localToGlobal(w.Offset.zero) & render.size;
  }

  @override
  w.Widget build(w.BuildContext context) => widget.child;
}

/// Step-by-step walkthrough that points at parts of the screen: a card beside the step's
/// [TourTarget], which stays lit while the rest is dimmed, with skip, previous, next, and finish
/// controls. The target is scrolled into view, and the card and the light follow it.
///
/// The card takes the focus as the tour opens and with each step, and gives it back. Escape and
/// Back skip the tour.
class Tour extends w.StatelessWidget {
  const Tour({
    super.key,
    required this.open,
    required this.steps,
    this.currentStep = 0,
    this.skipLabel,
    this.previousLabel,
    this.nextLabel,
    this.finishLabel,
    this.onStepChanged,
    this.onOpenChanged,
    this.onComplete,
  });

  final bool open;
  final List<TourStep> steps;
  final int currentStep;
  final String? skipLabel;
  final String? previousLabel;
  final String? nextLabel;
  final String? finishLabel;
  final w.ValueChanged<int>? onStepChanged;
  final w.ValueChanged<bool>? onOpenChanged;
  final w.VoidCallback? onComplete;

  @override
  w.Widget build(w.BuildContext context) => ModalPanel(
    open: open && steps.isNotEmpty,
    onClose: () => onOpenChanged?.call(false),
    entry: PanelEntry.fade,
    dims: false,
    closeLabel: skipLabel ?? Labels.of(context).skip,
    child: steps.isEmpty ? const w.SizedBox.shrink() : _TourStage(tour: this),
  );
}

/// What a tour draws over the screen: the scrim with the light in it, and the card.
class _TourStage extends w.StatefulWidget {
  const _TourStage({required this.tour});
  final Tour tour;

  @override
  w.State<_TourStage> createState() => _TourStageState();
}

class _TourStageState extends w.State<_TourStage> {
  final _card = w.FocusNode(debugLabel: 'Tour');
  final _lit = w.ValueNotifier<w.Rect?>(null);
  _TourTargetState? _shown;

  int get _index =>
      widget.tour.currentStep.clamp(0, widget.tour.steps.length - 1);
  TourStep get _step => widget.tour.steps[_index];

  @override
  void initState() {
    super.initState();
    _follow();
  }

  @override
  void didUpdateWidget(_TourStage oldWidget) {
    super.didUpdateWidget(oldWidget);
    final old = oldWidget.tour;
    if (old.steps[old.currentStep.clamp(0, old.steps.length - 1)].id !=
        _step.id) {
      // To the card itself, so that a screen reader reads the step and not the button pressed.
      _card.requestFocus();
      _shown = null;
    }
  }

  @override
  void dispose() {
    _card.dispose();
    _lit.dispose();
    super.dispose();
  }

  // After each frame that is drawn anyway: a target moves for more reasons than a scroll or a
  // resize, and may come on the screen only after the step has.
  void _follow() {
    w.WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _find();
      _follow();
    });
  }

  void _find() {
    final target = _TourTargetState.find(_step.target);
    final box = target?.box;
    final stage = context.findRenderObject()! as RenderBox;
    if (target != null && box != null && target != _shown) {
      _shown = target;
      _bringIntoView(target);
    }
    _lit.value = target?.box
        ?.shift(-stage.localToGlobal(w.Offset.zero))
        .inflate(AcmeTheme.of(context).space.s1);
  }

  /// To the middle of what it scrolls in, which leaves the card a side; not at all where all of it
  /// is in sight.
  void _bringIntoView(_TourTargetState target) {
    var sight = w.MediaQuery.paddingOf(context)
        .deflateRect(w.Offset.zero & w.MediaQuery.sizeOf(context));
    var at = target.context;
    for (
      var scrollable = w.Scrollable.maybeOf(at);
      scrollable != null;
      scrollable = w.Scrollable.maybeOf(at)
    ) {
      at = scrollable.context;
      if (at.findRenderObject() case final RenderBox view) {
        sight = sight.intersect(view.localToGlobal(w.Offset.zero) & view.size);
      }
    }
    final box = target.box!;
    if (box.top >= sight.top &&
        box.bottom <= sight.bottom &&
        box.left >= sight.left &&
        box.right <= sight.right) {
      return;
    }
    // At once: the tour is over the page, and a scroll under its scrim is no help to follow.
    w.Scrollable.ensureVisible(target.context, alignment: 0.5);
  }

  void _go(int step, AcmeHaptic haptic) {
    triggerAcmeHaptic(haptic);
    widget.tour.onStepChanged?.call(step);
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final safe = w.MediaQuery.paddingOf(context);
    return w.ValueListenableBuilder(
      valueListenable: _lit,
      builder: (_, lit, card) => w.Stack(
        fit: w.StackFit.expand,
        children: [
          // Takes every press beside the card, the lit part included: only Skip, Escape and Back
          // leave the tour.
          w.GestureDetector(
            behavior: w.HitTestBehavior.opaque,
            excludeFromSemantics: true,
            onTap: () {},
            child: w.CustomPaint(
              painter: _Scrim(
                lit: lit,
                color: theme.colors.scrim,
                radius: theme.radius.md,
              ),
            ),
          ),
          w.CustomSingleChildLayout(
            delegate: _Beside(
              lit: lit,
              gap: theme.space.s2,
              margin: w.EdgeInsets.fromLTRB(
                math.max(safe.left, theme.space.s4),
                math.max(safe.top, theme.space.s4),
                math.max(safe.right, theme.space.s4),
                math.max(safe.bottom, theme.space.s4),
              ),
              width: theme.space.s16 * 6,
            ),
            child: card,
          ),
        ],
      ),
      child: _buildCard(context, theme),
    );
  }

  w.Widget _buildCard(w.BuildContext context, AcmeThemeData theme) {
    final tour = widget.tour, step = _step, index = _index;
    final labels = Labels.of(context), colors = theme.colors;
    final length = tour.steps.length;
    final isLast = index == length - 1;
    final progress = labels.formatStepProgress(index + 1, length);
    return w.Focus(
      focusNode: _card,
      autofocus: true,
      child: w.Semantics(
        container: true,
        explicitChildNodes: true,
        scopesRoute: true,
        namesRoute: true,
        liveRegion: true,
        role: SemanticsRole.dialog,
        label: '${step.title}, $progress',
        child: w.Container(
          padding: w.EdgeInsets.all(theme.space.s4),
          decoration: w.BoxDecoration(
            color: colors.tourBackground,
            borderRadius: w.BorderRadius.circular(theme.radius.md),
            border: w.Border.all(
              color: colors.tourBorder,
              width: theme.border.widthThin,
            ),
            boxShadow: [theme.shadow.overlay.toBoxShadow()],
          ),
          child: w.Column(
            mainAxisSize: w.MainAxisSize.min,
            crossAxisAlignment: w.CrossAxisAlignment.stretch,
            spacing: theme.space.s3,
            children: [
              w.Row(
                crossAxisAlignment: w.CrossAxisAlignment.baseline,
                textBaseline: w.TextBaseline.alphabetic,
                spacing: theme.space.s2,
                children: [
                  w.Expanded(
                    child: w.Semantics(
                      header: true,
                      child: w.Text(
                        step.title,
                        style: theme.text(
                          theme.typography.bodyStrong,
                          colors.tourText,
                        ),
                      ),
                    ),
                  ),
                  w.Text(
                    '${index + 1} / $length',
                    semanticsLabel: progress,
                    style: theme.text(
                      theme.typography.footnote,
                      colors.tourText,
                    ),
                  ),
                ],
              ),
              // A long text scrolls, and leaves the controls on the screen.
              w.Flexible(
                child: w.SingleChildScrollView(
                  child: w.Text(
                    step.description,
                    style: theme.text(theme.typography.body, colors.tourText),
                  ),
                ),
              ),
              w.Wrap(
                alignment: w.WrapAlignment.spaceBetween,
                spacing: theme.space.s2,
                runSpacing: theme.space.s2,
                children: [
                  Button(
                    label: tour.skipLabel ?? labels.skip,
                    onPressed: () => tour.onOpenChanged?.call(false),
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                  w.Row(
                    mainAxisSize: w.MainAxisSize.min,
                    spacing: theme.space.s2,
                    children: [
                      if (index > 0)
                        Button(
                          label: tour.previousLabel ?? labels.back,
                          onPressed: () => _go(index - 1, AcmeHaptic.selection),
                          variant: ButtonVariant.secondary,
                          size: ControlSize.sm,
                        ),
                      if (isLast)
                        Button(
                          label: tour.finishLabel ?? labels.finish,
                          onPressed: () {
                            triggerAcmeHaptic(AcmeHaptic.notificationSuccess);
                            tour.onComplete?.call();
                            tour.onOpenChanged?.call(false);
                          },
                          variant: ButtonVariant.primary,
                          size: ControlSize.sm,
                        )
                      else
                        Button(
                          label: tour.nextLabel ?? labels.next,
                          onPressed: () => _go(index + 1, AcmeHaptic.selection),
                          variant: ButtonVariant.primary,
                          size: ControlSize.sm,
                        ),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The scrim, with a hole where the target is.
class _Scrim extends w.CustomPainter {
  const _Scrim({required this.lit, required this.color, required this.radius});
  final w.Rect? lit;
  final w.Color color;
  final double radius;

  @override
  void paint(w.Canvas canvas, w.Size size) {
    final path = w.Path()
      ..fillType = w.PathFillType.evenOdd
      ..addRect(w.Offset.zero & size);
    if (lit case final lit?) {
      path.addRRect(w.RRect.fromRectAndRadius(lit, w.Radius.circular(radius)));
    }
    canvas.drawPath(path, w.Paint()..color = color);
  }

  @override
  bool shouldRepaint(_Scrim old) =>
      old.lit != lit || old.color != color || old.radius != radius;
}

/// Puts the card under the lit part of the screen, or over it where only that side has the room,
/// and where neither has, on the side with more; inside the screen in any case. Without a lit part
/// it is in the middle.
class _Beside extends w.SingleChildLayoutDelegate {
  const _Beside({
    required this.lit,
    required this.gap,
    required this.margin,
    required this.width,
  });
  final w.Rect? lit;
  final double gap, width;
  final w.EdgeInsets margin;

  @override
  w.BoxConstraints getConstraintsForChild(w.BoxConstraints constraints) {
    final room = margin.deflateSize(constraints.biggest);
    return w.BoxConstraints(
      maxWidth: math.min(width, math.max(0, room.width)),
      maxHeight: math.max(0, room.height),
    );
  }

  @override
  w.Offset getPositionForChild(w.Size size, w.Size childSize) {
    final within = margin.deflateRect(w.Offset.zero & size);
    final right = math.max(within.left, within.right - childSize.width);
    final lowest = math.max(within.top, within.bottom - childSize.height);
    final lit = this.lit;
    if (lit == null) {
      return w.Offset((within.left + right) / 2, (within.top + lowest) / 2);
    }
    final roomUnder = within.bottom - lit.bottom - gap;
    final roomOver = lit.top - gap - within.top;
    final height = childSize.height;
    final under =
        height <= roomUnder || (height > roomOver && roomUnder >= roomOver);
    return w.Offset(
      (lit.center.dx - childSize.width / 2).clamp(within.left, right),
      (under ? lit.bottom + gap : lit.top - gap - height).clamp(
        within.top,
        lowest,
      ),
    );
  }

  @override
  bool shouldRelayout(_Beside old) =>
      old.lit != lit ||
      old.gap != gap ||
      old.margin != margin ||
      old.width != width;
}
