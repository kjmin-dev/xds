import '../../../acme_ui.dart';
import '../shared.dart';

class DividerSpecimen extends StatelessWidget {
  const DividerSpecimen({super.key});

  @override
  Widget build(BuildContext context) =>
      specimenColumn(context, [Text('Inbox'), Divider(), Text('Archive')]);
}
