import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import 'defaults.dart';
import 'pressable.dart';
import 'theme.dart';

enum BarListTone { accent, neutral, success, warning, danger }

enum BarListSize { sm, md }

/// One item in a [BarList].
@immutable
class BarListItem {
  const BarListItem({
    required this.id,
    required this.label,
    required this.value,
    this.formattedValue,
  });

  final String id;
  final String label;
  final double value;
  final String? formattedValue;
}

/// Horizontal proportional ranking bars pairing each item label with a relative bar width and value.
class BarList extends StatelessWidget {
  const BarList({
    super.key,
    required this.label,
    required this.items,
    this.max,
    this.tone,
    this.size,
    this.showValues = true,
    this.sort = false,
    this.onSelect,
  });

  final String label;
  final List<BarListItem> items;
  final double? max;

  /// Without one, it is the closest [Defaults]' or `accent`.
  final BarListTone? tone;

  /// Without one, it is the closest [Defaults]' or `md`.
  final BarListSize? size;
  final bool showValues;
  final bool sort;
  final ValueChanged<String>? onSelect;

  static String _formatValue(double value) {
    if (!value.isFinite) return '0';
    return value == value.roundToDouble()
        ? value.round().toString()
        : value.toString();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final defaults = Defaults.of(context).barList;
    final resolvedTone = tone ?? defaults.tone ?? BarListTone.accent;
    final resolvedSize = size ?? defaults.size ?? BarListSize.md;

    final fillColor = switch (resolvedTone) {
      BarListTone.accent => c.barListFill,
      BarListTone.neutral => c.barListTrack,
      BarListTone.success => c.statusSuccessSubtle,
      BarListTone.warning => c.statusWarningSubtle,
      BarListTone.danger => c.statusDangerSubtle,
    };

    final ordered = sort
        ? ([...items]..sort((a, b) => b.value.compareTo(a.value)))
        : items;

    var peak = 0.0;
    if (max != null && max!.isFinite && max! > 0) {
      peak = max!;
    } else {
      for (final item in ordered) {
        if (item.value.isFinite && item.value > peak) {
          peak = item.value;
        }
      }
    }

    final minHeight = resolvedSize == BarListSize.sm ? 28.0 : 36.0;
    final labelRole = resolvedSize == BarListSize.sm
        ? theme.typography.detail
        : theme.typography.body;
    final labelStyle = theme.text(labelRole, c.textPrimary);
    final valueStyle = theme
        .text(theme.typography.detail, c.textSecondary)
        .copyWith(fontFeatures: const [FontFeature.tabularFigures()]);
    final radius = BorderRadius.circular(theme.radius.sm);

    return Semantics(
      label: label,
      container: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: theme.space.s2,
        children: [
          for (final item in ordered)
            _BarListRow(
              item: item,
              fraction: peak > 0 && item.value.isFinite
                  ? (math.max(0.0, item.value) / peak).clamp(0.0, 1.0)
                  : 0.0,
              displayValue: item.formattedValue ?? _formatValue(item.value),
              showValues: showValues,
              fillColor: fillColor,
              minHeight: minHeight,
              radius: radius,
              padding: EdgeInsets.symmetric(
                horizontal: theme.space.s2,
                vertical: theme.space.s1,
              ),
              gap: theme.space.s2,
              labelStyle: labelStyle,
              valueStyle: valueStyle,
              onSelect: onSelect,
            ),
        ],
      ),
    );
  }
}

class _BarListRow extends StatelessWidget {
  const _BarListRow({
    required this.item,
    required this.fraction,
    required this.displayValue,
    required this.showValues,
    required this.fillColor,
    required this.minHeight,
    required this.radius,
    required this.padding,
    required this.gap,
    required this.labelStyle,
    required this.valueStyle,
    required this.onSelect,
  });

  final BarListItem item;
  final double fraction;
  final String displayValue;
  final bool showValues;
  final Color fillColor;
  final double minHeight;
  final BorderRadius radius;
  final EdgeInsets padding;
  final double gap;
  final TextStyle labelStyle;
  final TextStyle valueStyle;
  final ValueChanged<String>? onSelect;

  @override
  Widget build(BuildContext context) {
    final content = ConstrainedBox(
      constraints: BoxConstraints(minHeight: minHeight),
      child: Stack(
        alignment: AlignmentDirectional.centerStart,
        children: [
          Positioned.fill(
            child: ExcludeSemantics(
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: FractionallySizedBox(
                  widthFactor: fraction,
                  heightFactor: 1.0,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: fillColor,
                      borderRadius: radius,
                    ),
                  ),
                ),
              ),
            ),
          ),
          Padding(
            padding: padding,
            child: Row(
              spacing: gap,
              children: [
                Expanded(
                  child: Text(
                    item.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: labelStyle,
                  ),
                ),
                if (showValues) Text(displayValue, style: valueStyle),
              ],
            ),
          ),
        ],
      ),
    );

    if (onSelect == null) {
      return ClipRRect(borderRadius: radius, child: content);
    }

    return Semantics(
      button: true,
      label: showValues ? '${item.label}, $displayValue' : item.label,
      excludeSemantics: true,
      child: Pressable(
        onPressed: () => onSelect!(item.id),
        radius: radius,
        minTarget: false,
        builder: (pressed, hovered) => ClipRRect(
          borderRadius: radius,
          child: Opacity(opacity: pressed ? 0.72 : 1.0, child: content),
        ),
      ),
    );
  }
}
