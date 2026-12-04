import '../../../acme_ui.dart';
import '../shared.dart';

class SearchFieldSpecimen extends StatefulWidget {
  const SearchFieldSpecimen({super.key});

  @override
  State<SearchFieldSpecimen> createState() => _SearchFieldSpecimenState();
}

class _SearchFieldSpecimenState extends State<SearchFieldSpecimen> {
  String field = '';

  void edit(String value) => setState(() => field = value);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    SearchField(
      label: 'Search files',
      value: field,
      placeholder: 'Search files',
      clearLabel: 'Clear search',
      onChanged: edit,
    ),
    SearchField(
      label: 'Unavailable search',
      value: 'Archived',
      disabled: true,
      onChanged: edit,
    ),
  ]);
}
