// What says how far something is, or what it reports: a bar, the files of an upload, a toast.

import 'package:acme_ui/acme_ui.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

Widget _host(
  Widget child, {
  bool lessMotion = false,
  TextDirection direction = TextDirection.ltr,
}) => WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  builder: (context, navigator) => MediaQuery(
    data: MediaQuery.of(context).copyWith(disableAnimations: lessMotion),
    child: Directionality(
      textDirection: direction,
      child: AcmeTheme(
        input: Input.touch,
        brightness: Brightness.light,
        child: navigator!,
      ),
    ),
  ),
  home: Align(
    alignment: Alignment.topLeft,
    child: SizedBox(width: 200, child: child),
  ),
);

/// The semantics of the bar that [label] names.
SemanticsData _bar(WidgetTester tester, String label) => tester
    .getSemantics(
      find.byWidgetPredicate((it) => it is ProgressBar && it.label == label),
    )
    .getSemanticsData();

void main() {
  final colors = defaultTheme.light;

  group('ProgressBar', () {
    testWidgets('a bar with a value says its percentage, and nothing moves', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(const ProgressBar(value: 0.6, label: 'Upload')),
      );
      await tester.pumpAndSettle();
      final bar = _bar(tester, 'Upload');
      expect((bar.role, bar.value), (SemanticsRole.progressBar, '60%'));
      semantics.dispose();
    });

    // behavior: ProgressBar.showsUnknownLength
    testWidgets('without a value a part of the bar goes across it, and no '
        'percentage is said', (tester) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(_host(const ProgressBar(label: 'Search')));
      final bar = _bar(tester, 'Search');
      expect((bar.role, bar.value), (SemanticsRole.loadingSpinner, ''));
      expect((bar.minValue, bar.maxValue), (null, null));
      // Two fifths of the bar wide, from before its start to past its end in one beat.
      final painted = find.descendant(
        of: find.byType(ProgressBar),
        matching: find.byType(CustomPaint),
      );
      Future<double> left() async {
        await tester.pump(const Duration(milliseconds: 200));
        late double at;
        expect(
          painted,
          paints..something((name, arguments) {
            if (name != #drawRRect) return false;
            final part = arguments[0] as RRect;
            expect(part.width, 80);
            expect(
              (arguments[1] as Paint).color,
              isSameColorAs(colors.progressFill),
            );
            at = part.left;
            return true;
          }),
        );
        return at;
      }

      final steps = [for (var i = 0; i < 5; i++) await left()];
      expect(steps, [...steps]..sort());
      expect(steps.toSet(), hasLength(5));
      expect(steps.last, lessThan(200));
      // The next beat comes in at the start again.
      expect(await left(), lessThan(steps.first));
      semantics.dispose();
    });

    testWidgets('from right to left it comes in on the right', (tester) async {
      await tester.pumpWidget(
        _host(const ProgressBar(label: 'Search'), direction: TextDirection.rtl),
      );
      expect(
        find.descendant(
          of: find.byType(ProgressBar),
          matching: find.byType(CustomPaint),
        ),
        paints..rrect(
          rrect: RRect.fromRectAndRadius(
            const Rect.fromLTWH(200, 0, 80, 8),
            const Radius.circular(4),
          ),
        ),
      );
    });

    testWidgets('with less motion the whole bar has a paler fill', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(const ProgressBar(label: 'Search'), lessMotion: true),
      );
      // Nothing is left to wait for: nothing moves.
      await tester.pumpAndSettle();
      final fill = find.descendant(
        of: find.byType(ProgressBar),
        matching: find.byWidgetPredicate(
          (it) =>
              it is ColoredBox &&
              it.color == colors.progressFill.withValues(alpha: .5),
        ),
      );
      expect(tester.getSize(fill), tester.getSize(find.byType(ProgressBar)));
    });

    testWidgets('a bar that comes to know its length stops moving', (
      tester,
    ) async {
      await tester.pumpWidget(_host(const ProgressBar(label: 'Search')));
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pumpWidget(
        _host(const ProgressBar(value: 0.2, label: 'Search')),
      );
      await tester.pumpAndSettle();
    });
  });

  // behavior: FileUpload.showsUploads
  testWidgets('each file shows how far its upload is, that it is there, or '
      'what went wrong', (tester) async {
    final semantics = tester.ensureSemantics();
    var files = const [
      UploadFile(name: 'report.pdf', size: 120, status: UploadStatus.uploading),
      UploadFile(
        name: 'chart.png',
        size: 60,
        status: UploadStatus.uploading,
        progress: 0.4,
      ),
    ];
    late StateSetter refresh;
    await tester.pumpWidget(
      _host(
        StatefulBuilder(
          builder: (_, setState) {
            refresh = setState;
            return FileUpload(
              label: 'Documents',
              multiple: true,
              files: files,
              onChanged: (next) => setState(() => files = next),
            );
          },
        ),
      ),
    );
    Future<void> goOn(List<UploadFile> next) async {
      refresh(() => files = next);
      await tester.pump();
    }

    Finder bar(String name) =>
        find.byWidgetPredicate((it) => it is ProgressBar && it.label == name);
    expect(_bar(tester, 'report.pdf').value, '');
    expect(_bar(tester, 'chart.png').value, '40%');

    // The focus stays in the row while its file goes on.
    Finder remove(String name) => find.byWidgetPredicate(
      (it) => it is IconButton && it.label == 'Remove $name',
    );
    final focus = Focus.of(
      tester.element(
        find.descendant(of: remove('report.pdf'), matching: find.byType(Icon)),
      ),
    )..requestFocus();
    await tester.pump();
    expect(focus.hasPrimaryFocus, isTrue);
    await goOn(const [
      UploadFile(
        name: 'report.pdf',
        size: 120,
        status: UploadStatus.uploading,
        progress: 0.25,
      ),
      UploadFile(
        name: 'chart.png',
        size: 60,
        status: UploadStatus.failed,
        error: 'The server is full.',
      ),
    ]);
    expect(focus.hasPrimaryFocus, isTrue);
    expect(_bar(tester, 'report.pdf').value, '25%');
    expect(bar('chart.png'), findsNothing);
    expect(
      tester.getSemantics(find.text('The server is full.')),
      isSemantics(label: 'The server is full.', isLiveRegion: true),
    );

    await goOn(const [
      UploadFile(name: 'report.pdf', size: 120, status: UploadStatus.uploaded),
      UploadFile(name: 'chart.png', size: 60, status: UploadStatus.failed),
    ]);
    expect(focus.hasPrimaryFocus, isTrue);
    expect(bar('report.pdf'), findsNothing);
    expect(find.bySemanticsLabel('Success'), findsOneWidget);
    expect(find.text('Error'), findsOneWidget);
    // The person takes the file out as any other.
    await tester.tap(remove('chart.png'));
    await tester.pump();
    expect(files.map((file) => file.name), ['report.pdf']);
    semantics.dispose();
  });

  group('Toast', () {
    /// The sign and the color of the mark in the toast, if it has one.
    (String, Color?)? mark(WidgetTester tester) {
      final mark = find.byType(ToneMark);
      if (mark.evaluate().isEmpty) return null;
      final sign = tester.widget<w.Text>(
        find.descendant(of: mark, matching: find.byType(w.Text)),
      );
      final circle = tester.widget<Container>(
        find.descendant(of: mark, matching: find.byType(Container)),
      );
      return (sign.data!, (circle.decoration! as BoxDecoration).color);
    }

    // behavior: Toast.marksTone
    testWidgets('each tone puts a mark of its own before the message', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      const message = 'The draft was deleted.';
      final seen = <(String, Color?)?>[];
      for (final tone in ToastTone.values) {
        await tester.pumpWidget(
          _host(
            Toast(
              open: true,
              onClose: () {},
              message: message,
              duration: Duration.zero,
              tone: tone,
            ),
          ),
        );
        await tester.pumpAndSettle();
        seen.add(mark(tester));
        // A screen reader reads the message alone.
        expect(
          tester.getSemantics(find.text(message)),
          isSemantics(label: message, isLiveRegion: true),
        );
        if (tone != ToastTone.neutral) {
          expect(
            tester.getRect(find.byType(ToneMark)).right,
            lessThan(tester.getRect(find.text(message)).left),
          );
        }
      }
      expect(seen, [
        null,
        ('i', colors.toastInfo),
        ('✓', colors.toastSuccess),
        ('!', colors.toastWarning),
        ('×', colors.toastDanger),
      ]);
      semantics.dispose();
    });

    testWidgets('a queued toast has its own tone, and not the one apps give '
        'toasts', (tester) async {
      Widget queue(QueuedToast toast) => _host(
        Defaults(
          value: const ComponentDefaults(
            toast: ToastDefaults(tone: ToastTone.info),
          ),
          child: ToastQueue(toasts: [toast], onClose: (_) {}),
        ),
      );
      await tester.pumpWidget(
        queue(
          const QueuedToast(
            id: 1,
            message: 'Not sent',
            duration: Duration.zero,
            tone: ToastTone.danger,
          ),
        ),
      );
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(mark(tester)?.$1, '×');
      await tester.pumpWidget(
        queue(
          const QueuedToast(id: 2, message: 'Moved', duration: Duration.zero),
        ),
      );
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(find.text('Moved'), findsOneWidget);
      expect(mark(tester), isNull);
    });
  });
}
