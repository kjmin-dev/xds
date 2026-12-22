import '../../../acme_ui.dart';
import '../shared.dart';

class SourcesSpecimen extends StatelessWidget {
  const SourcesSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Sources(
      label: 'Cited sources',
      variant: SourcesVariant.inline,
      items: const [
        SourceItem(
          id: '1',
          title: 'Design Tokens Spec',
          domain: 'designtokens.org',
          url: 'https://designtokens.org',
        ),
        SourceItem(
          id: '2',
          title: 'WCAG 2.2 Contrast',
          domain: 'w3.org',
          url: 'https://w3.org/WAI',
        ),
      ],
      onSelect: (_) {},
    ),
  ]);
}
