import '../../../acme_ui.dart';
import '../shared.dart';

class ProgressBarSpecimen extends StatelessWidget {
  const ProgressBarSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    ProgressBar(value: 0, label: 'Queued'),
    ProgressBar(value: 0.4, label: 'Uploading'),
    ProgressBar(value: 1, label: 'Complete'),
    ProgressBar(label: 'Searching'),
  ]);
}
