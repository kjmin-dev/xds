import 'dart:async';

import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart' show ControlSize;
import 'elapsed.dart';
import 'icon.dart';
import 'indicators.dart';
import 'labels.dart';
import 'pressable.dart';
import 'status_dot.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Status of an individual [ReasoningStep].
enum ReasoningStepStatus { pending, running, done }

/// One reasoning step rendered inside [Reasoning].
@immutable
final class ReasoningStep {
  const ReasoningStep({
    required this.id,
    required this.label,
    this.detail,
    this.status = ReasoningStepStatus.done,
  });

  final String id;
  final String label;
  final String? detail;
  final ReasoningStepStatus status;
}

/// Collapsible chain of thought with the status of each step. While [streaming] it counts the
/// seconds since it began and keeps the last count when it ends, unless the app gives
/// [durationMs].
class Reasoning extends StatefulWidget {
  const Reasoning({
    super.key,
    required this.steps,
    this.title,
    this.summary,
    this.streaming = false,
    this.durationMs,
    this.open,
    this.defaultOpen = false,
    this.onOpenChanged,
  });

  final List<ReasoningStep> steps;
  final String? title;
  final String? summary;
  final bool streaming;
  final int? durationMs;
  final bool? open;
  final bool defaultOpen;
  final ValueChanged<bool>? onOpenChanged;

  @override
  State<Reasoning> createState() => _ReasoningState();
}

class _ReasoningState extends State<Reasoning> {
  late bool _uncontrolledOpen = widget.defaultOpen;

  bool get _isOpen => widget.open ?? _uncontrolledOpen;

  Timer? _clock;
  int? _seconds;

  @override
  void initState() {
    super.initState();
    _count();
  }

  @override
  void didUpdateWidget(Reasoning old) {
    super.didUpdateWidget(old);
    if (widget.streaming != old.streaming ||
        (widget.durationMs == null) != (old.durationMs == null)) {
      _count();
    }
  }

  @override
  void dispose() {
    _clock?.cancel();
    super.dispose();
  }

  void _count() {
    _clock?.cancel();
    _clock = null;
    if (!widget.streaming || widget.durationMs != null) return;
    _seconds = 0;
    // The timer's own count includes the beats it missed while the app was busy.
    _clock = Timer.periodic(
      const Duration(seconds: 1),
      (clock) => setState(() => _seconds = clock.tick),
    );
  }

  void _toggle() {
    final next = !_isOpen;
    if (widget.open == null) {
      setState(() => _uncontrolledOpen = next);
    }
    widget.onOpenChanged?.call(next);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final resolvedTitle = widget.title ?? labels.reasoning;
    final corner = BorderRadius.circular(theme.radius.md);
    final summary = switch (widget.summary) {
      final text? when text.isNotEmpty => text,
      _ => null,
    };
    final elapsed = switch ((widget.durationMs, _seconds)) {
      (final ms?, _) => formatElapsed(ms),
      (_, final seconds?) => '${seconds}s',
      _ => null,
    };

    return Container(
      decoration: BoxDecoration(
        color: c.backgroundSurface,
        borderRadius: corner,
        border: Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: ClipRRect(
        borderRadius: corner,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Semantics(
              button: true,
              expanded: _isOpen,
              label: [resolvedTitle, ?summary, ?elapsed].join(', '),
              excludeSemantics: true,
              onTap: _toggle,
              child: Pressable(
                onPressed: _toggle,
                builder: (pressed, hovered) => Container(
                  padding: EdgeInsets.all(theme.space.s3),
                  color: pressed || hovered ? c.backgroundBase : null,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Row(
                          spacing: theme.space.s2,
                          children: [
                            if (widget.streaming)
                              const Spinner(size: ControlSize.sm)
                            else
                              Icon(
                                IconName.sparkles,
                                size: IconSize.sm,
                                color: c.accentDefault,
                              ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                spacing: theme.space.s1,
                                children: [
                                  Text(
                                    resolvedTitle,
                                    style: theme.text(
                                      theme.typography.bodyStrong,
                                      c.textPrimary,
                                    ),
                                  ),
                                  if (summary != null)
                                    Text(
                                      summary,
                                      style: theme.text(
                                        theme.typography.footnote,
                                        c.textSecondary,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        spacing: theme.space.s2,
                        children: [
                          if (elapsed != null)
                            Text(
                              elapsed,
                              style: theme.text(
                                theme.typography.footnote,
                                c.textSecondary,
                              ),
                            ),
                          Icon(
                            _isOpen ? IconName.chevronUp : IconName.chevronDown,
                            size: IconSize.sm,
                            color: c.textSecondary,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            if (_isOpen && widget.steps.isNotEmpty) ...[
              Container(height: theme.border.widthThin, color: c.borderDefault),
              Padding(
                padding: EdgeInsets.all(theme.space.s3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: theme.space.s2,
                  children: [
                    for (final step in widget.steps)
                      Semantics(
                        container: true,
                        excludeSemantics: true,
                        // The dot tells the status by its color alone.
                        label: [
                          step.label,
                          switch (step.status) {
                            ReasoningStepStatus.pending => labels.statusPending,
                            ReasoningStepStatus.running => labels.statusRunning,
                            ReasoningStepStatus.done => labels.statusSuccess,
                          },
                          if (step.detail case final detail?
                              when detail.isNotEmpty)
                            detail,
                        ].join(', '),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: theme.space.s2,
                          children: [
                            SizedBox(
                              // Level with the first line of the step.
                              height: MediaQuery.textScalerOf(context).scale(
                                theme.typography.body.fontSize! *
                                    theme.typography.body.height!,
                              ),
                              child: Align(
                                widthFactor: 1,
                                child: StatusDot(
                                  tone: switch (step.status) {
                                    ReasoningStepStatus.pending =>
                                      StatusDotTone.neutral,
                                    ReasoningStepStatus.running =>
                                      StatusDotTone.accent,
                                    ReasoningStepStatus.done =>
                                      StatusDotTone.success,
                                  },
                                  size: StatusDotSize.sm,
                                  pulse:
                                      step.status ==
                                      ReasoningStepStatus.running,
                                ),
                              ),
                            ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                spacing: theme.space.s1,
                                children: [
                                  Text(
                                    step.label,
                                    style: theme.text(
                                      theme.typography.body,
                                      c.textPrimary,
                                    ),
                                  ),
                                  if (step.detail != null &&
                                      step.detail!.isNotEmpty)
                                    Text(
                                      step.detail!,
                                      style: theme.text(
                                        theme.typography.footnote,
                                        c.textSecondary,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
