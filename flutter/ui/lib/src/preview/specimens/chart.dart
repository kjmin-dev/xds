import '../../../acme_ui.dart';
import '../shared.dart';

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May'];

const _series = [
  ChartSeries(id: 'rev', label: 'Revenue', data: [42, 58, 51, 74, 86]),
  ChartSeries(id: 'cost', label: 'Costs', data: [28, 34, 32, 41, 46]),
];

const _share = [
  ChartSeries(id: 'share', label: 'Share', data: [45, 30, 25]),
];

class ChartSpecimen extends StatelessWidget {
  const ChartSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    Chart(
      label: 'Revenue line chart',
      variant: ChartVariant.line,
      series: _series,
      categories: _months,
      height: 160,
    ),
    Chart(
      label: 'Revenue bar chart',
      variant: ChartVariant.bar,
      series: _series,
      categories: _months,
      height: 160,
    ),
    Chart(
      label: 'Traffic share donut chart',
      variant: ChartVariant.donut,
      series: _share,
      categories: ['Web', 'iOS', 'Android'],
      height: 160,
    ),
  ]);
}
