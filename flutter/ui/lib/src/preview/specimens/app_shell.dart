import '../../../acme_ui.dart';
import '../shared.dart';

class AppShellSpecimen extends StatelessWidget {
  const AppShellSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    const SizedBox(
      height: 160,
      child: AppShell(
        title: 'Workspace',
        child: Text(
          'Adaptive shell main region',
          variant: TextVariant.body,
          tone: TextTone.secondary,
        ),
      ),
    ),
  ]);
}
