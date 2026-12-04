import '../../../acme_ui.dart';
import '../shared.dart';

class SpinnerSpecimen extends StatelessWidget {
  const SpinnerSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, [
    for (final size in ControlSize.values)
      Spinner(size: size, label: 'Loading'),
  ]);
}
