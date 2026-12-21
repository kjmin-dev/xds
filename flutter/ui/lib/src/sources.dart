import 'package:flutter/widgets.dart' hide Icon;

import 'badges.dart';
import 'choices.dart';
import 'defaults.dart';
import 'icon.dart';
import 'labels.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Display variant of [Sources].
enum SourcesVariant { inline, list }

/// One cited source rendered by [Sources].
@immutable
final class SourceItem {
  const SourceItem({
    required this.id,
    required this.title,
    this.url,
    this.domain,
    this.snippet,
  });

  final String id;
  final String title;
  final String? url;
  final String? domain;
  final String? snippet;
}

/// Displays inline citation pills or an expandable list of cited references with title,
/// domain/URL, and optional snippet.
class Sources extends StatelessWidget {
  const Sources({
    super.key,
    required this.label,
    required this.items,
    this.variant,
    this.onSelect,
  });

  final String label;
  final List<SourceItem> items;
  final SourcesVariant? variant;
  final ValueChanged<String>? onSelect;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final resolvedLabel = label.isNotEmpty ? label : labels.sources;
    final resolvedVariant =
        variant ??
        Defaults.of(context).sources.variant ??
        SourcesVariant.inline;

    return Semantics(
      container: true,
      label: resolvedLabel,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          Text(
            resolvedLabel,
            style: theme.text(theme.typography.label, c.textSecondary),
          ),
          if (resolvedVariant == SourcesVariant.inline)
            Wrap(
              spacing: theme.space.s2,
              runSpacing: theme.space.s2,
              children: [
                for (final (index, item) in items.indexed)
                  Chip(
                    label:
                        '[${index + 1}] ${(item.domain != null && item.domain!.isNotEmpty) ? item.domain! : item.title}',
                    onPressed: onSelect != null
                        ? () => onSelect!(item.id)
                        : null,
                    variant: ChipVariant.standard,
                    disabled: onSelect == null,
                  ),
              ],
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: theme.space.s2,
              children: [
                for (final (index, item) in items.indexed)
                  _SourceRow(
                    index: index + 1,
                    item: item,
                    onTap: onSelect != null ? () => onSelect!(item.id) : null,
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

class _SourceRow extends StatelessWidget {
  const _SourceRow({required this.index, required this.item, this.onTap});

  final int index;
  final SourceItem item;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final corner = BorderRadius.circular(theme.radius.md);
    final host = (item.domain != null && item.domain!.isNotEmpty)
        ? item.domain
        : item.url;

    final card = Container(
      padding: EdgeInsets.all(theme.space.s3),
      decoration: BoxDecoration(
        color: c.backgroundSurface,
        borderRadius: corner,
        border: Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: theme.space.s2,
        children: [
          Badge(label: '$index', tone: BadgeTone.neutral),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: theme.space.s1,
              children: [
                Text(
                  item.title,
                  style: theme.text(theme.typography.bodyStrong, c.textPrimary),
                ),
                if (host != null && host.isNotEmpty)
                  Text(
                    host,
                    style: theme.text(
                      theme.typography.footnote,
                      c.textSecondary,
                    ),
                  ),
                if (item.snippet != null && item.snippet!.isNotEmpty)
                  Text(
                    item.snippet!,
                    style: theme.text(theme.typography.detail, c.textSecondary),
                  ),
              ],
            ),
          ),
          if (onTap != null)
            Icon(
              IconName.externalLink,
              size: IconSize.sm,
              color: c.textSecondary,
            ),
        ],
      ),
    );

    if (onTap == null) return card;
    return Semantics(
      button: true,
      label: item.title,
      child: Pressable(onPressed: onTap, builder: (_, _) => card),
    );
  }
}
