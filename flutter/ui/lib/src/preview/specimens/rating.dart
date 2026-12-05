import '../../../acme_ui.dart';
import '../shared.dart';

class RatingSpecimen extends StatelessWidget {
  const RatingSpecimen({super.key});
  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    Rating(label: 'Review', allowHalf: true),
    Rating(
      label: 'Average',
      value: 3.5,
      allowHalf: true,
      readOnly: true,
      size: ControlSize.sm,
    ),
    Rating(
      label: 'Unavailable',
      value: 2,
      disabled: true,
      size: ControlSize.lg,
    ),
  ]);
}
