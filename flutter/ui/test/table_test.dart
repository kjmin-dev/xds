import 'package:acme_ui/src/table.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('a press asks for the rows ascending, then the other way', () {
    const ascending = TableSort('name', SortDirection.ascending);
    expect(nextSort(null, 'name'), ascending);
    expect(
      nextSort(ascending, 'name'),
      const TableSort('name', SortDirection.descending),
    );
    expect(
      nextSort(const TableSort('name', SortDirection.descending), 'name'),
      ascending,
    );
    expect(
      nextSort(ascending, 'size'),
      const TableSort('size', SortDirection.ascending),
    );
  });
}
