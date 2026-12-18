import '../../../acme_ui.dart';
import '../shared.dart';

const _trend = [12.0, 18.0, 15.0, 22.0, 27.0, 25.0, 34.0];

class SparklineSpecimen extends StatelessWidget {
  const SparklineSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, const [
    Sparkline(
      data: _trend,
      label: 'Traffic trend',
      variant: SparklineVariant.line,
      tone: SparklineTone.accent,
    ),
    Sparkline(
      data: _trend,
      label: 'Uptime trend',
      variant: SparklineVariant.line,
      tone: SparklineTone.success,
    ),
    Sparkline(
      data: [30, 26, 22, 24, 18, 14, 10],
      label: 'Error rate trend',
      variant: SparklineVariant.bar,
      tone: SparklineTone.danger,
    ),
    Sparkline(
      data: _trend,
      label: 'Requests bar chart',
      variant: SparklineVariant.bar,
      tone: SparklineTone.neutral,
    ),
  ]);
}
