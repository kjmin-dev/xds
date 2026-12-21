import '../../../acme_ui.dart';
import '../shared.dart';

class FabSpecimen extends StatefulWidget {
  const FabSpecimen({super.key});

  @override
  State<FabSpecimen> createState() => _FabSpecimenState();
}

class _FabSpecimenState extends State<FabSpecimen> {
  bool _open = false;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Align(
      alignment: Alignment.centerRight,
      child: Fab(
        icon: IconName.plus,
        label: 'Quick actions',
        open: _open,
        actions: const [
          FabAction(id: 'note', label: 'New note', icon: IconName.fileText),
          FabAction(id: 'upload', label: 'Upload', icon: IconName.cloudUpload),
        ],
        onOpenChanged: (open) => setState(() => _open = open),
        onAction: (_) {},
      ),
    ),
  ]);
}
