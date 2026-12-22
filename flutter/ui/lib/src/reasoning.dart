import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart' show ControlSize;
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

/// Collapsible chain-of-thought disclosure displaying streaming or completed reasoning steps and
/// elapsed duration.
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
              label: resolvedTitle,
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
                                  if (widget.summary != null &&
                                      widget.summary!.isNotEmpty)
                                    Text(
                                      widget.summary!,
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
                          if (widget.durationMs != null)
                            Text(
                              _formatDuration(widget.durationMs!),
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
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: theme.space.s2,
                        children: [
                          Padding(
                            padding: EdgeInsets.only(top: theme.space.s1),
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
                              pulse: step.status == ReasoningStepStatus.running,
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

String _formatDuration(int durationMs) {
  if (durationMs >= 1000) {
    final tenths = (durationMs + 50) ~/ 100;
    return '${tenths ~/ 10}.${tenths % 10}s';
  }
  return '${durationMs}ms';
}
