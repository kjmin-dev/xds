import '../../../acme_ui.dart';

class SectionHeaderSpecimen extends StatelessWidget {
  const SectionHeaderSpecimen({super.key});

  @override
  Widget build(BuildContext context) => SectionHeader(
    title: 'Recent files',
    description: 'Files opened this week.',
    icon: IconName.clock,
    action: Button(label: 'View all', size: ControlSize.sm, onPressed: () {}),
  );
}
