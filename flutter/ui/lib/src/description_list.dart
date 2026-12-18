import 'package:flutter/widgets.dart' hide Text;

import 'defaults.dart';
import 'text.dart';
import 'theme.dart';

enum DescriptionListLayout { stacked, horizontal, grid }

@immutable
final class DescriptionItem {
  const DescriptionItem({
    this.id,
    required this.term,
    required this.description,
  });

  final String? id;
  final String term;
  final String description;
}

/// Displays structured term-and-description metadata pairs.
class DescriptionList extends StatelessWidget {
  const DescriptionList({
    super.key,
    required this.items,
    this.layout,
    this.columns = 2,
  });

  final List<DescriptionItem> items;

  /// Without one, it is the closest [Defaults]' or `stacked`.
  final DescriptionListLayout? layout;
  final int columns;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final resolvedLayout =
        layout ??
        Defaults.of(context).descriptionList.layout ??
        DescriptionListLayout.stacked;
    final clampedCols = columns <= 1 ? 1 : (columns >= 3 ? 3 : 2);

    if (resolvedLayout == DescriptionListLayout.grid) {
      final rows = <Widget>[];
      for (var i = 0; i < items.length; i += clampedCols) {
        final slice = items.sublist(
          i,
          i + clampedCols > items.length ? items.length : i + clampedCols,
        );
        rows.add(
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: theme.space.s4,
            children: [
              for (final item in slice)
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    spacing: theme.space.s1,
                    children: [
                      Text(
                        item.term,
                        variant: TextVariant.detail,
                        tone: TextTone.secondary,
                      ),
                      Text(
                        item.description,
                        variant: TextVariant.body,
                        tone: TextTone.primary,
                      ),
                    ],
                  ),
                ),
              for (var pad = slice.length; pad < clampedCols; pad++)
                const Expanded(child: SizedBox.shrink()),
            ],
          ),
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s4,
        children: rows,
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: theme.space.s3,
      children: [
        for (var i = 0; i < items.length; i++)
          if (resolvedLayout == DescriptionListLayout.horizontal)
            Container(
              padding: EdgeInsets.only(
                bottom: i == items.length - 1 ? 0 : theme.space.s2,
              ),
              decoration: i == items.length - 1
                  ? null
                  : BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: theme.colors.borderDefault,
                          width: theme.border.widthThin,
                        ),
                      ),
                    ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                spacing: theme.space.s4,
                children: [
                  Flexible(
                    child: Text(
                      items[i].term,
                      variant: TextVariant.detail,
                      tone: TextTone.secondary,
                    ),
                  ),
                  Flexible(
                    child: Text(
                      items[i].description,
                      variant: TextVariant.body,
                      tone: TextTone.primary,
                      align: TextAlign.end,
                    ),
                  ),
                ],
              ),
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              spacing: theme.space.s1,
              children: [
                Text(
                  items[i].term,
                  variant: TextVariant.detail,
                  tone: TextTone.secondary,
                ),
                Text(
                  items[i].description,
                  variant: TextVariant.body,
                  tone: TextTone.primary,
                ),
              ],
            ),
      ],
    );
  }
}
