import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon;

import 'defaults.dart';
import 'theme.dart';

/// Layout mode of a [DiffView].
enum DiffViewLayout { unified, split }

/// Line change kind within a [DiffView].
enum DiffLineType { context, added, removed }

/// One line rendered by [DiffView].
@immutable
final class DiffLine {
  const DiffLine({
    required this.type,
    required this.content,
    this.oldLine,
    this.newLine,
  });

  final DiffLineType type;
  final String content;
  final int? oldLine;
  final int? newLine;
}

/// Displays code or text additions and removals in a unified or split diff layout with optional
/// line numbers.
class DiffView extends StatelessWidget {
  const DiffView({
    super.key,
    required this.label,
    required this.lines,
    this.filename,
    this.layout,
    this.showLineNumbers = true,
  });

  final String label;
  final List<DiffLine> lines;
  final String? filename;
  final DiffViewLayout? layout;
  final bool showLineNumbers;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final resolvedLayout =
        layout ??
        Defaults.of(context).diffView.layout ??
        DiffViewLayout.unified;
    final corner = BorderRadius.circular(theme.radius.md);
    final monoStyle = theme
        .text(theme.typography.detail, c.textPrimary)
        .copyWith(
          fontFamily: theme.font.familyMono.firstOrNull,
          fontFamilyFallback: theme.font.familyMono.length > 1
              ? theme.font.familyMono.sublist(1)
              : null,
        );

    // As wide as the longest number, so that none wraps and the code lines up.
    final gutter = showLineNumbers ? _numberWidth(context, monoStyle) : null;

    return Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.region,
      label: label,
      child: Container(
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
              if (filename != null && filename!.isNotEmpty)
                Container(
                  padding: EdgeInsets.symmetric(
                    horizontal: theme.space.s3,
                    vertical: theme.space.s2,
                  ),
                  decoration: BoxDecoration(
                    color: c.backgroundBase,
                    border: Border(
                      bottom: BorderSide(
                        color: c.borderDefault,
                        width: theme.border.widthThin,
                      ),
                    ),
                  ),
                  child: Text(
                    filename!,
                    style: monoStyle.copyWith(
                      fontWeight: theme.typography.label.fontWeight,
                    ),
                  ),
                ),
              if (resolvedLayout == DiffViewLayout.unified)
                LayoutBuilder(
                  builder: (_, constraints) => SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: ConstrainedBox(
                      constraints: BoxConstraints(
                        minWidth: constraints.maxWidth,
                      ),
                      // A changed line is marked across the whole width, however short it is.
                      child: IntrinsicWidth(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            for (final line in lines)
                              _UnifiedLineRow(
                                line: line,
                                gutter: gutter,
                                monoStyle: monoStyle,
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                )
              else
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final pair in splitDiffRows(lines))
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: _SplitCell(
                              line: pair.$1,
                              isLeft: true,
                              gutter: gutter,
                              monoStyle: monoStyle,
                            ),
                          ),
                          Container(
                            width: theme.border.widthThin,
                            color: c.borderDefault,
                          ),
                          Expanded(
                            child: _SplitCell(
                              line: pair.$2,
                              isLeft: false,
                              gutter: gutter,
                              monoStyle: monoStyle,
                            ),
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

extension on DiffView {
  double _numberWidth(BuildContext context, TextStyle style) {
    var longest = 0;
    for (final line in lines) {
      longest = math.max(
        longest,
        math.max(line.oldLine ?? 0, line.newLine ?? 0),
      );
    }
    final text = TextPainter(
      text: TextSpan(text: '$longest', style: style),
      textDirection: TextDirection.ltr,
      textScaler: MediaQuery.textScalerOf(context),
    )..layout();
    final width = text.width.ceilToDouble();
    text.dispose();
    return width;
  }
}

class _UnifiedLineRow extends StatelessWidget {
  const _UnifiedLineRow({
    required this.line,
    required this.gutter,
    required this.monoStyle,
  });

  final DiffLine line;
  final double? gutter;
  final TextStyle monoStyle;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final bg = switch (line.type) {
      DiffLineType.added => c.diffAddedBg,
      DiffLineType.removed => c.diffRemovedBg,
      DiffLineType.context => c.backgroundSurface,
    };
    final fg = switch (line.type) {
      DiffLineType.added => c.diffAddedText,
      DiffLineType.removed => c.diffRemovedText,
      DiffLineType.context => c.textPrimary,
    };
    final prefix = switch (line.type) {
      DiffLineType.added => '+',
      DiffLineType.removed => '-',
      DiffLineType.context => ' ',
    };

    return Container(
      color: bg,
      padding: EdgeInsets.symmetric(
        horizontal: theme.space.s3,
        vertical: theme.space.s1,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          if (gutter != null) ...[
            SizedBox(
              width: gutter,
              child: Text(
                line.oldLine?.toString() ?? '',
                textAlign: TextAlign.end,
                style: monoStyle.copyWith(color: c.diffGutter),
              ),
            ),
            SizedBox(
              width: gutter,
              child: Text(
                line.newLine?.toString() ?? '',
                textAlign: TextAlign.end,
                style: monoStyle.copyWith(color: c.diffGutter),
              ),
            ),
          ],
          Text(prefix, style: monoStyle.copyWith(color: fg)),
          Text(
            line.content.isEmpty ? ' ' : line.content,
            style: monoStyle.copyWith(color: fg),
          ),
        ],
      ),
    );
  }
}

class _SplitCell extends StatelessWidget {
  const _SplitCell({
    required this.line,
    required this.isLeft,
    required this.gutter,
    required this.monoStyle,
  });

  final DiffLine? line;
  final bool isLeft;
  final double? gutter;
  final TextStyle monoStyle;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final bg = switch (line?.type) {
      DiffLineType.added => c.diffAddedBg,
      DiffLineType.removed => c.diffRemovedBg,
      _ => c.backgroundSurface,
    };
    final fg = switch (line?.type) {
      DiffLineType.added => c.diffAddedText,
      DiffLineType.removed => c.diffRemovedText,
      _ => c.textPrimary,
    };
    final prefix = switch (line?.type) {
      DiffLineType.added => '+',
      DiffLineType.removed => '-',
      _ => ' ',
    };
    final num = isLeft ? line?.oldLine : line?.newLine;

    return Container(
      color: bg,
      padding: EdgeInsets.symmetric(
        horizontal: theme.space.s2,
        vertical: theme.space.s1,
      ),
      child: Row(
        spacing: theme.space.s2,
        children: [
          if (gutter != null)
            SizedBox(
              width: gutter,
              child: Text(
                num?.toString() ?? '',
                textAlign: TextAlign.end,
                style: monoStyle.copyWith(color: c.diffGutter),
              ),
            ),
          Text(prefix, style: monoStyle.copyWith(color: fg)),
          Expanded(
            child: Text(
              line == null || line!.content.isEmpty ? ' ' : line!.content,
              overflow: TextOverflow.ellipsis,
              style: monoStyle.copyWith(color: fg),
            ),
          ),
        ],
      ),
    );
  }
}

/// The rows of the split view: removals with the additions after them beside, and what did not
/// change on both sides.
@visibleForTesting
List<(DiffLine?, DiffLine?)> splitDiffRows(List<DiffLine> lines) {
  final result = <(DiffLine?, DiffLine?)>[];
  var i = 0;
  while (i < lines.length) {
    final line = lines[i];
    if (line.type == DiffLineType.context) {
      result.add((line, line));
      i++;
    } else {
      final removed = <DiffLine>[];
      final added = <DiffLine>[];
      while (i < lines.length && lines[i].type == DiffLineType.removed) {
        removed.add(lines[i++]);
      }
      while (i < lines.length && lines[i].type == DiffLineType.added) {
        added.add(lines[i++]);
      }
      final count = removed.length > added.length
          ? removed.length
          : added.length;
      for (var k = 0; k < count; k++) {
        result.add((
          k < removed.length ? removed[k] : null,
          k < added.length ? added[k] : null,
        ));
      }
    }
  }
  return result;
}
