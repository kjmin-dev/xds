import '../../../acme_ui.dart';
import '../shared.dart';

class TextFieldSpecimen extends StatefulWidget {
  const TextFieldSpecimen({super.key});

  @override
  State<TextFieldSpecimen> createState() => _TextFieldSpecimenState();
}

class _TextFieldSpecimenState extends State<TextFieldSpecimen> {
  String field = '';
  String password = 'secret';

  void edit(String value) => setState(() => field = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    TextField(
      label: 'Name',
      value: field,
      placeholder: 'Full name',
      description: 'Shown on your profile.',
      onChanged: edit,
    ),
    TextField(
      label: 'Password',
      value: password,
      secure: true,
      placeholder: 'Enter password',
      onChanged: (next) => setState(() => password = next),
    ),
    TextField(
      label: 'Notes',
      value: field,
      multiline: true,
      rows: 2,
      maxLength: 80,
      onChanged: edit,
    ),
    TextField(
      label: 'Email',
      value: 'incomplete',
      error: 'Enter a valid address.',
      onChanged: edit,
    ),
    TextField(
      label: 'Workspace',
      value: 'Acme',
      disabled: true,
      onChanged: edit,
    ),
    TextField(
      label: 'Workspace ID',
      value: 'ws-7f3a9',
      description: 'Read-only, to select and copy.',
      readOnly: true,
      onChanged: edit,
    ),
  ]);
}
