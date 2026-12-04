import '../../../acme_ui.dart';
import '../shared.dart';

class PaginationSpecimen extends StatefulWidget {
  const PaginationSpecimen({super.key});

  @override
  State<PaginationSpecimen> createState() => _PaginationSpecimenState();
}

class _PaginationSpecimenState extends State<PaginationSpecimen> {
  int results = 4;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Pagination(
      count: 12,
      value: results,
      onChanged: (value) => setState(() => results = value),
    ),
    Pagination(count: 12, value: 11, onChanged: (_) {}),
    Pagination(count: 3, value: 1, onChanged: (_) {}),
  ]);
}
