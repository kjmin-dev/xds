import 'package:flutter/widgets.dart';

import 'defaults.dart';
import 'theme.dart';

enum TrackerTone { success, warning, danger, info, empty }

enum TrackerSize { sm, md, lg }

/// One discrete status block in a [Tracker].
@immutable
class TrackerSegment {
  const TrackerSegment({required this.id, required this.tone, this.label});

  final String id;
  final TrackerTone tone;
  final String? label;
}

/// Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.
class Tracker extends StatelessWidget {
  const Tracker({
    super.key,
    required this.label,
    required this.segments,
    this.size,
  });

  final String label;
  final List<TrackerSegment> segments;

  /// Without one, it is the closest [Defaults]' or `md`.
  final TrackerSize? size;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final defaults = Defaults.of(context).tracker;
    final resolvedSize = size ?? defaults.size ?? TrackerSize.md;
    final height = switch (resolvedSize) {
      TrackerSize.sm => 16.0,
      TrackerSize.md => 24.0,
      TrackerSize.lg => 32.0,
    };
    final radius = BorderRadius.circular(theme.radius.sm);

    Color toneColor(TrackerTone tone) => switch (tone) {
      TrackerTone.success => c.trackerSuccess,
      TrackerTone.warning => c.trackerWarning,
      TrackerTone.danger => c.trackerDanger,
      TrackerTone.info => c.trackerInfo,
      TrackerTone.empty => c.trackerEmpty,
    };

    return Semantics(
      label: label,
      container: true,
      child: SizedBox(
        height: height,
        width: double.infinity,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 2,
          children: [
            for (final segment in segments)
              Expanded(
                child: Semantics(
                  label: segment.label ?? segment.tone.name,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: toneColor(segment.tone),
                      borderRadius: radius,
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
