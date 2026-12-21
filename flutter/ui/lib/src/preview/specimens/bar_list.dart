import '../../../acme_ui.dart';
import '../shared.dart';

const _pages = [
  BarListItem(id: 'home', label: '/home', value: 456, formattedValue: '456'),
  BarListItem(id: 'docs', label: '/docs', value: 312, formattedValue: '312'),
  BarListItem(
    id: 'pricing',
    label: '/pricing',
    value: 198,
    formattedValue: '198',
  ),
];

class BarListSpecimen extends StatelessWidget {
  const BarListSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    BarList(
      label: 'Top pages',
      items: _pages,
      tone: BarListTone.accent,
      size: BarListSize.md,
    ),
    BarList(
      label: 'Latency by route',
      items: _pages,
      tone: BarListTone.success,
      size: BarListSize.sm,
      sort: true,
    ),
  ]);
}
