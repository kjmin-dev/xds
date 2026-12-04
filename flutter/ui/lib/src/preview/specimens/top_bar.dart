import '../../../acme_ui.dart';

class TopBarSpecimen extends StatelessWidget {
  const TopBarSpecimen({super.key});

  @override
  Widget build(BuildContext context) => TopBar(
    title: 'Settings',
    onBack: () {},
    trailing: Button(
      label: 'Edit',
      variant: ButtonVariant.ghost,
      size: ControlSize.sm,
      onPressed: () {},
    ),
  );
}
