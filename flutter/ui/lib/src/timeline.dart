import 'package:flutter/widgets.dart' as w;

import 'text.dart';
import 'theme.dart';

enum TimelineTone { neutral, accent, success, warning, danger }

@w.immutable
final class TimelineItem {
  const TimelineItem({
    required this.id,
    required this.title,
    this.description,
    this.timestamp,
    this.tone = TimelineTone.neutral,
  });

  final String id;
  final String title;
  final String? description;
  final String? timestamp;
  final TimelineTone tone;
}

/// Displays a chronological vertical list of events with status markers and connecting rails.
class Timeline extends w.StatelessWidget {
  const Timeline({super.key, required this.items});

  final List<TimelineItem> items;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);

    return w.Column(
      crossAxisAlignment: w.CrossAxisAlignment.stretch,
      mainAxisSize: w.MainAxisSize.min,
      children: [
        for (var i = 0; i < items.length; i++)
          _TimelineRow(
            item: items[i],
            isLast: i == items.length - 1,
            theme: theme,
          ),
      ],
    );
  }
}

class _TimelineRow extends w.StatelessWidget {
  const _TimelineRow({
    required this.item,
    required this.isLast,
    required this.theme,
  });

  final TimelineItem item;
  final bool isLast;
  final AcmeThemeData theme;

  @override
  w.Widget build(w.BuildContext context) {
    final colors = theme.colors;
    final dotColor = switch (item.tone) {
      TimelineTone.accent => colors.textAccent,
      TimelineTone.success => colors.statusSuccess,
      TimelineTone.warning => colors.statusWarning,
      TimelineTone.danger => colors.statusDanger,
      TimelineTone.neutral => colors.textSecondary,
    };

    return w.IntrinsicHeight(
      child: w.Row(
        crossAxisAlignment: w.CrossAxisAlignment.stretch,
        spacing: theme.space.s3,
        children: [
          w.ExcludeSemantics(
            child: w.Padding(
              padding: const w.EdgeInsets.only(top: 6),
              child: w.Column(
                children: [
                  w.DecoratedBox(
                    decoration: w.BoxDecoration(
                      color: dotColor,
                      shape: w.BoxShape.circle,
                    ),
                    child: const w.SizedBox(width: 10, height: 10),
                  ),
                  if (!isLast)
                    w.Expanded(
                      child: w.Container(
                        width: theme.border.widthThin,
                        margin: w.EdgeInsets.only(top: theme.space.s1),
                        constraints: w.BoxConstraints(
                          minHeight: theme.space.s4,
                        ),
                        color: colors.borderDefault,
                      ),
                    ),
                ],
              ),
            ),
          ),
          w.Expanded(
            child: w.Padding(
              padding: w.EdgeInsets.only(bottom: isLast ? 0 : theme.space.s4),
              child: w.Column(
                crossAxisAlignment: w.CrossAxisAlignment.start,
                mainAxisSize: w.MainAxisSize.min,
                spacing: theme.space.s1,
                children: [
                  w.Row(
                    crossAxisAlignment: w.CrossAxisAlignment.baseline,
                    textBaseline: w.TextBaseline.alphabetic,
                    mainAxisAlignment: w.MainAxisAlignment.spaceBetween,
                    spacing: theme.space.s2,
                    children: [
                      w.Flexible(
                        child: Text(
                          item.title,
                          variant: TextVariant.bodyStrong,
                          tone: TextTone.primary,
                        ),
                      ),
                      if (item.timestamp case final ts?)
                        w.Text(
                          ts,
                          style: theme.text(
                            theme.typography.detail,
                            colors.textTertiary,
                          ),
                        ),
                    ],
                  ),
                  if (item.description case final desc?)
                    Text(
                      desc,
                      variant: TextVariant.detail,
                      tone: TextTone.secondary,
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
