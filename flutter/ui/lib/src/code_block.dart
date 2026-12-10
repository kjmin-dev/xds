import 'package:flutter/widgets.dart' hide Icon;

import 'copy_button.dart';
import 'theme.dart';

/// A monospace code block with optional header, language badge, line numbers, and copy action.
class CodeBlock extends StatelessWidget {
  const CodeBlock({
    super.key,
    required this.code,
    this.language,
    this.title,
    this.showLineNumbers = false,
    this.copyable = true,
    this.copyLabel,
    this.copiedLabel,
    this.onCopy,
  });

  final String code;
  final String? language;
  final String? title;
  final bool showLineNumbers;
  final bool copyable;
  final String? copyLabel;
  final String? copiedLabel;
  final ValueChanged<String>? onCopy;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final lines = code.split('\n');
    final hasHeader =
        (title != null && title!.isNotEmpty) ||
        (language != null && language!.isNotEmpty) ||
        copyable;
    final corner = BorderRadius.circular(theme.radius.md);
    final monoStyle = theme
        .text(theme.typography.detail, c.textPrimary)
        .copyWith(
          fontFamily: theme.font.familyMono.firstOrNull,
          fontFamilyFallback: theme.font.familyMono.length > 1
              ? theme.font.familyMono.sublist(1)
              : null,
        );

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
            if (hasHeader)
              Container(
                padding: EdgeInsets.symmetric(
                  horizontal: theme.space.s3,
                  vertical: theme.space.s2,
                ),
                decoration: BoxDecoration(
                  color: c.tableHeaderBackground,
                  border: Border(
                    bottom: BorderSide(
                      color: c.borderDefault,
                      width: theme.border.widthThin,
                    ),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        spacing: theme.space.s2,
                        children: [
                          if (title != null && title!.isNotEmpty)
                            Flexible(
                              child: Text(
                                title!,
                                overflow: TextOverflow.ellipsis,
                                style: theme.text(
                                  theme.typography.label,
                                  c.textPrimary,
                                ),
                              ),
                            ),
                          if (language != null && language!.isNotEmpty)
                            Text(
                              language!,
                              style: theme.text(
                                theme.typography.footnote,
                                c.textSecondary,
                              ),
                            ),
                        ],
                      ),
                    ),
                    if (copyable)
                      CopyButton(
                        value: code,
                        label: copyLabel,
                        copiedLabel: copiedLabel,
                        variant: CopyButtonVariant.ghost,
                        size: CopyButtonSize.sm,
                        onCopy: onCopy,
                      ),
                  ],
                ),
              ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: EdgeInsets.all(theme.space.s3),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (final (index, line) in lines.indexed)
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (showLineNumbers)
                          SizedBox(
                            width: theme.space.s6,
                            child: Text(
                              '${index + 1}',
                              textAlign: TextAlign.end,
                              style: monoStyle.copyWith(color: c.textSecondary),
                            ),
                          ),
                        if (showLineNumbers) SizedBox(width: theme.space.s2),
                        Text(line.isEmpty ? ' ' : line, style: monoStyle),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
