import 'package:flutter/widgets.dart' hide Icon;

import 'badges.dart';
import 'button.dart' show ControlSize;
import 'elapsed.dart';
import 'icon.dart';
import 'indicators.dart';
import 'labels.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Execution status of a [ToolCall].
enum ToolCallStatus { pending, running, success, error }

/// Collapsible execution trace card showing a tool invocation name, status, duration, input
/// payload, and output result.
class ToolCall extends StatefulWidget {
  const ToolCall({
    super.key,
    required this.name,
    required this.status,
    this.input,
    this.output,
    this.durationMs,
    this.open,
    this.defaultOpen = false,
    this.onOpenChanged,
  });

  final String name;
  final ToolCallStatus status;
  final String? input;
  final String? output;
  final int? durationMs;
  final bool? open;
  final bool defaultOpen;
  final ValueChanged<bool>? onOpenChanged;

  @override
  State<ToolCall> createState() => _ToolCallState();
}

class _ToolCallState extends State<ToolCall> {
  late bool _uncontrolledOpen = widget.defaultOpen;

  bool get _isOpen => widget.open ?? _uncontrolledOpen;

  bool get _hasPayload =>
      (widget.input != null && widget.input!.isNotEmpty) ||
      (widget.output != null && widget.output!.isNotEmpty);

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
    final corner = BorderRadius.circular(theme.radius.md);
    final monoStyle = theme
        .text(theme.typography.detail, c.textPrimary)
        .copyWith(
          fontFamily: theme.font.familyMono.firstOrNull,
          fontFamilyFallback: theme.font.familyMono.length > 1
              ? theme.font.familyMono.sublist(1)
              : null,
        );

    final badgeTone = switch (widget.status) {
      ToolCallStatus.pending => BadgeTone.neutral,
      ToolCallStatus.running => BadgeTone.accent,
      ToolCallStatus.success => BadgeTone.success,
      ToolCallStatus.error => BadgeTone.danger,
    };

    final statusLabel = switch (widget.status) {
      ToolCallStatus.pending => labels.statusPending,
      ToolCallStatus.running => labels.statusRunning,
      ToolCallStatus.success => labels.statusSuccess,
      ToolCallStatus.error => labels.statusError,
    };

    final elapsed = switch (widget.durationMs) {
      final ms? => formatElapsed(ms),
      null => null,
    };
    final canToggle = _hasPayload || widget.onOpenChanged != null;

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
              button: canToggle,
              expanded: _hasPayload ? _isOpen : null,
              label: [widget.name, statusLabel, ?elapsed].join(', '),
              excludeSemantics: true,
              onTap: canToggle ? _toggle : null,
              child: Pressable(
                onPressed: canToggle ? _toggle : null,
                builder: (pressed, hovered) => Container(
                  padding: EdgeInsets.all(theme.space.s3),
                  color: canToggle && (pressed || hovered)
                      ? c.backgroundBase
                      : null,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Row(
                          spacing: theme.space.s2,
                          children: [
                            switch (widget.status) {
                              ToolCallStatus.running => const Spinner(
                                size: ControlSize.sm,
                              ),
                              ToolCallStatus.success => Icon(
                                IconName.circleCheck,
                                size: IconSize.sm,
                                color: c.statusSuccess,
                              ),
                              ToolCallStatus.error => Icon(
                                IconName.circleX,
                                size: IconSize.sm,
                                color: c.statusDanger,
                              ),
                              ToolCallStatus.pending => Icon(
                                IconName.clock,
                                size: IconSize.sm,
                                color: c.textSecondary,
                              ),
                            },
                            Expanded(
                              child: Text(
                                widget.name,
                                overflow: TextOverflow.ellipsis,
                                style: monoStyle.copyWith(
                                  fontWeight:
                                      theme.typography.bodyStrong.fontWeight,
                                ),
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
                          Badge(label: statusLabel, tone: badgeTone),
                          if (_hasPayload)
                            Icon(
                              _isOpen
                                  ? IconName.chevronUp
                                  : IconName.chevronDown,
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
            if (_isOpen && _hasPayload) ...[
              Container(height: theme.border.widthThin, color: c.borderDefault),
              Padding(
                padding: EdgeInsets.all(theme.space.s3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: theme.space.s2,
                  children: [
                    if (widget.input != null && widget.input!.isNotEmpty)
                      _PayloadBlock(
                        heading: labels.toolInput,
                        body: widget.input!,
                        monoStyle: monoStyle,
                      ),
                    if (widget.output != null && widget.output!.isNotEmpty)
                      _PayloadBlock(
                        heading: labels.toolOutput,
                        body: widget.output!,
                        monoStyle: monoStyle,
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

class _PayloadBlock extends StatelessWidget {
  const _PayloadBlock({
    required this.heading,
    required this.body,
    required this.monoStyle,
  });

  final String heading;
  final String body;
  final TextStyle monoStyle;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: theme.space.s1,
      children: [
        Text(
          heading,
          style: theme.text(theme.typography.footnote, c.textSecondary),
        ),
        Container(
          padding: EdgeInsets.all(theme.space.s2),
          decoration: BoxDecoration(
            color: c.backgroundBase,
            borderRadius: BorderRadius.circular(theme.radius.sm),
            border: Border.all(
              color: c.borderDefault,
              width: theme.border.widthThin,
            ),
          ),
          child: Text(body, style: monoStyle),
        ),
      ],
    );
  }
}
