import '../../../acme_ui.dart';
import '../shared.dart';

class MeterSpecimen extends StatelessWidget {
  const MeterSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    Meter(
      label: 'Storage used',
      value: 42,
      valueLabel: '42 GB / 100 GB',
      tone: MeterTone.accent,
    ),
    Meter(
      label: 'CPU headroom',
      value: 82,
      low: 30,
      high: 75,
      optimum: 90,
      valueLabel: '82%',
      tone: MeterTone.auto,
    ),
    Meter(
      label: 'Memory pressure',
      value: 68,
      low: 40,
      high: 80,
      optimum: 20,
      valueLabel: '68%',
      tone: MeterTone.auto,
    ),
    Meter(
      label: 'Disk quota',
      value: 92,
      low: 40,
      high: 80,
      optimum: 20,
      valueLabel: '92%',
      tone: MeterTone.auto,
    ),
  ]);
}
