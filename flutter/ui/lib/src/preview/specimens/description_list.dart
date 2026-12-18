import '../../../acme_ui.dart';
import '../shared.dart';

const _items = [
  DescriptionItem(id: 'region', term: 'Region', description: 'us-east-1'),
  DescriptionItem(id: 'runtime', term: 'Runtime', description: 'Flutter 3.29'),
  DescriptionItem(id: 'status', term: 'Status', description: 'Healthy'),
  DescriptionItem(id: 'tier', term: 'Tier', description: 'Production'),
];

class DescriptionListSpecimen extends StatelessWidget {
  const DescriptionListSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    DescriptionList(items: _items, layout: DescriptionListLayout.stacked),
    DescriptionList(items: _items, layout: DescriptionListLayout.horizontal),
    DescriptionList(
      items: _items,
      layout: DescriptionListLayout.grid,
      columns: 2,
    ),
  ]);
}
