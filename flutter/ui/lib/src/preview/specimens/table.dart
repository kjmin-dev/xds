import '../../../acme_ui.dart';
import '../shared.dart';

class TableSpecimen extends StatefulWidget {
  const TableSpecimen({super.key});

  @override
  State<TableSpecimen> createState() => _TableSpecimenState();
}

class _TableSpecimenState extends State<TableSpecimen> {
  TableSort fileSort = const TableSort('modified', SortDirection.descending);

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Table(
      label: 'Files',
      columns: _fileColumns(sortable: true),
      rows: _fileRows(fileSort),
      sort: fileSort,
      onSortChanged: (sort) => setState(() => fileSort = sort),
    ),
    Table(
      label: 'Shared files',
      columns: _fileColumns(sortable: false),
      rows: const [],
      empty: 'Nothing has been shared with you yet.',
    ),
    SizedBox(
      height: AcmeTheme.of(context).space.s16 * 4,
      child: Table(
        label: 'Releases',
        columns: const [
          TableColumn(key: 'version', label: 'Version'),
          TableColumn(key: 'date', label: 'Date'),
          TableColumn(key: 'state', label: 'State'),
          TableColumn(key: 'channel', label: 'Channel'),
          TableColumn(key: 'downloads', label: 'Downloads', end: true),
        ],
        rows: [
          for (var number = 1; number <= 30; number++)
            TableRow(
              id: '$number',
              cells: [
                '1.${30 - number}.0',
                'Week $number',
                'Stable',
                'Production',
                '${number * 120}',
              ],
            ),
        ],
        stickyHeader: true,
        stickyFirstColumn: true,
      ),
    ),
    // Rows to press, whose state and action the app draws.
    Table(
      label: 'Services',
      columns: const [
        TableColumn(key: 'name', label: 'Service'),
        TableColumn(key: 'state', label: 'State', custom: true, minWidth: 120),
        TableColumn(
          key: 'action',
          label: 'Action',
          custom: true,
          minWidth: 120,
        ),
      ],
      rows: const [
        TableRow(id: 'gateway', cells: ['Gateway', 'Running', '']),
        TableRow(id: 'mail', cells: ['Mail', 'Stopped', '']),
        TableRow(id: 'search', cells: ['Search', 'Failing', '']),
      ],
      reorderableColumns: true,
      onRowPressed: (_) {},
      renderCell: (cell) => cell.column == 'state'
          ? Badge(
              label: cell.value,
              dot: true,
              tone: switch (cell.value) {
                'Running' => BadgeTone.success,
                'Failing' => BadgeTone.danger,
                _ => BadgeTone.neutral,
              },
            )
          : Button(label: 'Restart', size: ControlSize.sm, onPressed: () {}),
    ),
  ]);
}

// What the files table shows, and the values its rows are sorted by: the size in bytes and the
// day as YYYY-MM-DD, beside the text of their cells. The same as the web preview's.
const _files = [
  (
    'brief',
    'Project brief.pdf',
    'Ada Lovelace',
    2400000,
    '2.4 MB',
    '2026-03-10',
    'Mar 10, 2026',
  ),
  (
    'budget',
    'Budget 2026.xlsx',
    'Grace Hopper',
    860000,
    '860 KB',
    '2026-03-12',
    'Mar 12, 2026',
  ),
  (
    'logo',
    'Logo.svg',
    'Ada Lovelace',
    48000,
    '48 KB',
    '2026-02-27',
    'Feb 27, 2026',
  ),
  (
    'notes',
    'Meeting notes.md',
    'Alan Turing',
    12000,
    '12 KB',
    '2026-03-14',
    'Mar 14, 2026',
  ),
];

List<TableColumn> _fileColumns({required bool sortable}) => [
  TableColumn(key: 'name', label: 'Name', sortable: sortable),
  const TableColumn(key: 'owner', label: 'Owner'),
  TableColumn(key: 'size', label: 'Size', end: true, sortable: sortable),
  TableColumn(key: 'modified', label: 'Modified', sortable: sortable),
];

/// The files in the order the sort asks for, which the app keeps: the table does not sort.
List<TableRow> _fileRows(TableSort sort) {
  final files = [..._files]
    ..sort(
      (a, b) => switch (sort.column) {
        'size' => a.$4.compareTo(b.$4),
        'modified' => a.$6.compareTo(b.$6),
        _ => a.$2.compareTo(b.$2),
      },
    );
  final ordered = sort.direction == SortDirection.descending
      ? files.reversed
      : files;
  return [
    for (final file in ordered)
      TableRow(id: file.$1, cells: [file.$2, file.$3, file.$5, file.$7]),
  ];
}
