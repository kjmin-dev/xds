import '../../../acme_ui.dart';
import '../shared.dart';

class TagInputSpecimen extends StatefulWidget {
  const TagInputSpecimen({super.key});

  @override
  State<TagInputSpecimen> createState() => _TagInputSpecimenState();
}

class _TagInputSpecimenState extends State<TagInputSpecimen> {
  List<String> tags = ['design-systems', 'flutter'];

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    TagInput(
      label: 'Reviewers',
      values: tags,
      placeholder: 'Add a tag...',
      onValuesChanged: (next) => setState(() => tags = next),
    ),
  ]);
}
