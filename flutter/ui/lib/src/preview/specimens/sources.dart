import '../../../acme_ui.dart';
import '../shared.dart';

class SourcesSpecimen extends StatelessWidget {
  const SourcesSpecimen({super.key});

  static const _items = [
    SourceItem(
      id: '1',
      title: 'Design Tokens Format',
      domain: 'designtokens.org',
      url: 'https://designtokens.org',
      snippet:
          'A vendor-neutral format for exchanging design tokens between tools.',
    ),
    SourceItem(
      id: '2',
      title: 'WCAG 2.2 Contrast',
      domain: 'w3.org',
      url: 'https://w3.org/WAI',
      snippet:
          'Text has a contrast ratio of at least 4.5:1 with what is behind it.',
    ),
    SourceItem(id: '3', title: 'Release notes'),
  ];

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final variant in SourcesVariant.values)
      Sources(
        label: 'Cited sources',
        variant: variant,
        items: _items,
        onSelect: (_) {},
      ),
  ]);
}
