import '../../../acme_ui.dart';
import '../shared.dart';

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const _series = [
  ChartSeries(id: 'revenue', label: 'Revenue', data: [24, 38, 32, 48, 54, 62]),
  ChartSeries(id: 'cost', label: 'Cost', data: [18, 22, 20, 28, 30, 34]),
];
const _result = [
  ChartSeries(id: 'web', label: 'Web', data: [12, 18, -6, -14, 9, 21]),
  ChartSeries(
    id: 'native',
    label: 'Native',
    data: [-8, 0, 5, -11, 14, 12.5],
    colorIndex: 4,
  ),
];
const _share = [
  ChartSeries(id: 'share', label: 'Share', data: [42, 28, 18, 12]),
];
const _platforms = ['Web', 'iOS', 'Android', 'Desktop'];

class ChartSpecimen extends StatelessWidget {
  const ChartSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final (label, variant, series, categories) in const [
      ('Revenue trend', ChartVariant.line, _series, _months),
      ('Cumulative growth', ChartVariant.area, _series, _months),
      ('Monthly comparison', ChartVariant.bar, _series, _months),
      // From zero, up and down; a zero has no bar.
      ('Net result', ChartVariant.bar, _result, _months),
      ('Net result, filled', ChartVariant.area, _result, _months),
      ('Platform share', ChartVariant.donut, _share, _platforms),
      ('Platform share, whole', ChartVariant.pie, _share, _platforms),
    ])
      Chart(
        label: label,
        variant: variant,
        series: series,
        categories: categories,
        height: 180,
      ),
  ]);
}
