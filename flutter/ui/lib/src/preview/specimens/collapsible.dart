import '../../../acme_ui.dart';
import '../shared.dart';

class CollapsibleSpecimen extends StatelessWidget {
  const CollapsibleSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    Collapsible(
      title: 'Release notes',
      defaultOpen: true,
      child: Text(
        'Includes density tokens, reduced motion, and new components.',
      ),
    ),
  ]);
}
