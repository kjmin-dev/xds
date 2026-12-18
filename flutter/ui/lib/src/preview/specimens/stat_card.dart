import '../../../acme_ui.dart';
import '../shared.dart';

class StatCardSpecimen extends StatelessWidget {
  const StatCardSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    StatCard(
      label: 'Monthly active users',
      value: '48,290',
      delta: '+12.4%',
      deltaTone: StatDeltaTone.success,
      description: 'Compared to last 30 days',
      sparkline: [32, 35, 34, 39, 42, 45, 48],
    ),
    StatCard(
      label: 'Error rate',
      value: '0.42%',
      delta: '+0.11%',
      deltaTone: StatDeltaTone.danger,
      description: 'Across API gateways',
      sparkline: [0.2, 0.25, 0.28, 0.31, 0.36, 0.39, 0.42],
    ),
  ]);
}
