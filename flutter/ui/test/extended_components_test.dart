import 'package:acme_ui/acme_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(Widget child) => Directionality(
  textDirection: TextDirection.ltr,
  child: MediaQuery(
    data: const MediaQueryData(),
    child: AcmeTheme(child: Center(child: child)),
  ),
);

void main() {
  testWidgets('Collapsible toggles open state', (tester) async {
    await tester.pumpWidget(
      _host(const Collapsible(title: 'Details', child: Text('Hidden body'))),
    );
    expect(find.text('Hidden body'), findsNothing);
    await tester.tap(find.text('Details'));
    await tester.pump();
    expect(find.text('Hidden body'), findsOneWidget);
  });

  testWidgets('CopyButton switches to copiedLabel and calls onCopy', (
    tester,
  ) async {
    String? copied;
    await tester.pumpWidget(
      _host(
        CopyButton(
          value: 'xds doctor',
          label: 'Copy command',
          copiedLabel: 'Copied!',
          copiedDuration: 100,
          onCopy: (v) => copied = v,
        ),
      ),
    );
    expect(find.text('Copy command'), findsOneWidget);
    await tester.tap(find.text('Copy command'));
    await tester.pump();
    expect(copied, 'xds doctor');
    expect(find.text('Copied!'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 120));
    expect(find.text('Copy command'), findsOneWidget);
  });

  testWidgets('CodeBlock renders title, language, and line numbers', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const CodeBlock(
          title: 'CLI',
          language: 'sh',
          code: 'echo one\necho two',
          showLineNumbers: true,
        ),
      ),
    );
    expect(find.text('CLI'), findsOneWidget);
    expect(find.text('sh'), findsOneWidget);
    expect(find.text('1'), findsOneWidget);
    expect(find.text('2'), findsOneWidget);
    expect(find.text('echo one'), findsOneWidget);
  });

  testWidgets('FormField and Fieldset render labels and errors', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const Fieldset(
          legend: 'Account',
          description: 'Manage profile',
          child: FormField(
            label: 'Handle',
            required: true,
            error: 'Required',
            child: Text('input'),
          ),
        ),
      ),
    );
    expect(find.text('Account'), findsOneWidget);
    expect(find.text('Handle'), findsOneWidget);
    expect(find.text('*'), findsOneWidget);
    expect(find.text('Required'), findsOneWidget);
  });

  testWidgets('Table supports selectable rows and pagination', (tester) async {
    var selected = <String>[];
    var page = 1;
    await tester.pumpWidget(
      _host(
        Table(
          label: 'Items',
          columns: const [TableColumn(key: 'name', label: 'Name')],
          rows: const [
            TableRow(id: '1', cells: ['Alpha']),
            TableRow(id: '2', cells: ['Beta']),
            TableRow(id: '3', cells: ['Gamma']),
          ],
          selectable: true,
          selectedRows: selected,
          onSelectedRowsChanged: (next) => selected = next,
          page: page,
          pageSize: 2,
          totalRows: 3,
          onPageChanged: (next) => page = next,
        ),
      ),
    );
    expect(find.text('Alpha'), findsOneWidget);
    expect(find.text('Beta'), findsOneWidget);
    expect(find.text('Gamma'), findsNothing);
    expect(find.byType(Pagination), findsOneWidget);
  });
}
