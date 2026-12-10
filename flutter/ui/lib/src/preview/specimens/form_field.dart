import '../../../acme_ui.dart';
import '../shared.dart';

class FormFieldSpecimen extends StatelessWidget {
  const FormFieldSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    FormField(
      label: 'Workspace slug',
      required: true,
      description: 'Lowercase letters and hyphens only.',
      child: TextField(label: 'Slug', value: 'acme-design', onChanged: (_) {}),
    ),
  ]);
}
