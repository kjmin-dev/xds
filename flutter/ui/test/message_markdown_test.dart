import 'dart:convert';
import 'dart:io';
import 'dart:ui' show PointerDeviceKind, SemanticsAction, SemanticsActionEvent;

import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/arrival.dart';
import 'package:acme_ui/src/message.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/semantics.dart' show SemanticsNode;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

const _markdown = '''
## What failed

Two checks **failed** in [the *web* suite](https://xds.dev/runs/1):

3. `build`, on ~~Tuesday~~ today
4. `test`
   - in Safari

> Try it again.

```sh
pnpm test
```

| Check | Time |
| --- | --: |
| build | 12 |

---

<img src=x> ![A chart](https://xds.dev/chart.png) [no](javascript:alert(1))''';

w.Widget _host(w.Widget child) => w.WidgetsApp(
  color: const w.Color(0xff000000),
  pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: AcmeTheme(
    brightness: w.Brightness.light,
    child: w.SingleChildScrollView(child: child),
  ),
);

w.Widget _message(
  String content, {
  w.ValueChanged<String>? onLinkPress,
  bool streaming = false,
}) => Message(
  role: MessageRole.assistant,
  content: content,
  markdown: true,
  streaming: streaming,
  onLinkPress: onLinkPress,
);

List<Map<String, Object>> _runs(List<MarkdownRun> runs) => [
  for (final run in runs)
    {
      'text': run.text,
      if (run.bold) 'bold': true,
      if (run.italic) 'italic': true,
      if (run.strike) 'strike': true,
      if (run.code) 'code': true,
      'href': ?run.href,
    },
];

/// The blocks as `design/markdown-cases.json` writes them.
List<Map<String, Object>> _written(List<MarkdownBlock> blocks) => [
  for (final block in blocks)
    switch (block) {
      MarkdownParagraph(:final runs) => {
        'type': 'paragraph',
        'runs': _runs(runs),
      },
      MarkdownHeading(:final level, :final runs) => {
        'type': 'heading',
        'level': level,
        'runs': _runs(runs),
      },
      MarkdownCode(:final language, :final text) => {
        'type': 'code',
        'language': ?language,
        'text': text,
      },
      MarkdownQuote(:final blocks) => {
        'type': 'quote',
        'blocks': _written(blocks),
      },
      MarkdownList(:final start, :final items) => {
        'type': 'list',
        'start': ?start,
        'items': [for (final item in items) _written(item)],
      },
      MarkdownRule() => {'type': 'rule'},
      MarkdownTable(:final ends, :final header, :final rows) => {
        'type': 'table',
        'align': [for (final end in ends) end ? 'end' : 'start'],
        'header': header,
        'rows': rows,
      },
    },
];

int _depth(List<MarkdownBlock> blocks) => blocks.fold(0, (deepest, block) {
  final depth = switch (block) {
    MarkdownQuote(:final blocks) => 1 + _depth(blocks),
    MarkdownList(:final items) =>
      1 + items.map(_depth).reduce((a, b) => a > b ? a : b),
    _ => 0,
  };
  return depth > deepest ? depth : deepest;
});

/// How the piece [text] is drawn in the paragraph that has it.
w.TextStyle _look(WidgetTester tester, String paragraph, String text) {
  final drawn = tester.widget<w.RichText>(
    find.textContaining(paragraph, findRichText: true),
  );
  w.TextStyle? found;
  void visit(w.InlineSpan span, w.TextStyle around) {
    if (span is! w.TextSpan) return;
    final style = around.merge(span.style);
    if (span.text == text) found = style;
    for (final child in span.children ?? const <w.InlineSpan>[]) {
      visit(child, style);
    }
  }

  visit(drawn.text, const w.TextStyle());
  return found!;
}

/// Every node that assistive technology has, from the first.
List<SemanticsNode> _nodes(WidgetTester tester) {
  final found = <SemanticsNode>[];
  bool visit(SemanticsNode node) {
    found.add(node);
    node.visitChildren(visit);
    return true;
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  return found;
}

void main() {
  // behavior: Message.drawsMarkdown
  test(
    'the blocks of a message are those of the cases every client is held to',
    () {
      final file = File('../../design/markdown-cases.json').readAsStringSync();
      final cases = (jsonDecode(file) as Map)['cases'] as List;
      for (final example in cases.cast<Map<String, dynamic>>()) {
        final blocks = markdownBlocks(example['markdown'] as String);
        final name = example['name'] as String;
        expect(_written(blocks), example['blocks'], reason: name);
        expect(markdownText(blocks), example['text'], reason: name);
      }
    },
  );

  // behavior: Message.opensSafeLinks
  test('no address runs a script, whatever it is written as', () {
    for (final text in const [
      '[a](javascript:alert(1))',
      '[a](JavaScript:alert)',
      '[a](\tjavascript:alert)',
      '[a](data:text/html,x)',
      '[a](file:///etc/passwd)',
      '[a](//evil.example)',
      '[a](/admin)',
      '<javascript:alert(1)>',
      '![a](data:image/png;base64,x)',
    ]) {
      final runs = (markdownBlocks(text).single as MarkdownParagraph).runs;
      expect([for (final run in runs) ?run.href], isEmpty, reason: text);
    }
  });

  test('what no person writes is read in no time, and no deeper than it can be drawn', () {
    final watch = Stopwatch()..start();
    for (final piece in const [
      '*a ',
      '`a ``b ',
      '[',
      '>',
      '**__',
      '- ',
      '|-',
      '# ',
      '[a](',
      '~~a ',
      '1. ',
    ]) {
      expect(
        _depth(markdownBlocks(piece * 20000)),
        lessThanOrEqualTo(8),
        reason: piece,
      );
    }
    for (final text in [
      '```${'a' * 20000}`',
      '```${' ' * 20000}`',
      '${'~' * 20000}a`',
      '` ${'a' * 20000}`',
      '|\n-${' ' * 20000}x',
      '${'|a' * 20000}\n${'|-' * 20000}\n${'|\n' * 20000}',
    ]) {
      expect(markdownBlocks(text), isNotEmpty);
    }
    expect(watch.elapsed, lessThan(const Duration(seconds: 3)));
  });

  // behavior: Message.drawsMarkdown
  testWidgets(
    'in Markdown each block and mark is drawn as what it stands for',
    (tester) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(_host(_message(_markdown, onLinkPress: (_) {})));
      // The pieces of a paragraph are one text.
      const paragraph = 'Two checks failed in the web suite:';
      expect(_look(tester, paragraph, 'failed').fontWeight, w.FontWeight.w600);
      expect(_look(tester, paragraph, 'web').fontStyle, w.FontStyle.italic);
      const item = 'build, on Tuesday today';
      expect(
        _look(tester, item, 'Tuesday').decoration,
        w.TextDecoration.lineThrough,
      );
      expect(
        _look(tester, item, 'build').fontFamily,
        isNot(_look(tester, item, ' today').fontFamily),
      );
      for (final text in const [
        'What failed',
        '3.',
        '4.',
        'in Safari',
        'Try it again.',
        'sh',
        'pnpm test',
        '12',
        '<img src=x> A chart no',
      ]) {
        expect(
          find.text(text, findRichText: true),
          findsOneWidget,
          reason: text,
        );
      }
      // A list in a list is further in, and the dot before it says nothing.
      double left(String text) =>
          tester.getTopLeft(find.text(text, findRichText: true)).dx;
      expect(left('in Safari'), greaterThan(left('test')));
      final said = [for (final node in _nodes(tester)) node.label];
      expect(said, containsAll(['What failed', 'in Safari', 'Check, Time']));
      expect(said, isNot(contains('•')));
      semantics.dispose();
    },
  );

  testWidgets('without it the marks are drawn as they are written', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(const Message(role: MessageRole.user, content: '**as** written')),
    );
    expect(find.text('**as** written', findRichText: true), findsOneWidget);
  });

  // behavior: Message.opensSafeLinks
  testWidgets('the app opens a link with a safe address, and no other is one', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final opened = <String>[];
    await tester.pumpWidget(
      _host(_message(_markdown, onLinkPress: opened.add)),
    );
    Iterable<SemanticsNode> links() =>
        _nodes(tester).where((node) => node.flagsCollection.isLink);
    expect(
      [for (final link in links()) link.label],
      ['the web suite', 'A chart'],
    );
    await tester.tapOnText(find.textRange.ofSubstring('the web suite'));
    expect(opened, ['https://xds.dev/runs/1']);
    // So does a screen reader.
    tester.binding.performSemanticsAction(
      SemanticsActionEvent(
        type: SemanticsAction.tap,
        viewId: tester.view.viewId,
        nodeId: links().last.id,
      ),
    );
    await tester.pump();
    expect(opened.last, 'https://xds.dev/chart.png');
    await tester.tapOnText(find.textRange.ofSubstring('no'));
    expect(opened, hasLength(2));
    // Without the app nothing opens it, and it is text.
    await tester.pumpWidget(_host(_message(_markdown)));
    expect(links(), isEmpty);
    expect(
      _look(tester, 'Two checks', 'the ').decoration,
      isNot(w.TextDecoration.underline),
    );
    semantics.dispose();
  });

  // behavior: Message.drawsMarkdown
  testWidgets(
    'a screen reader is told what a new message says, without its marks',
    (tester) async {
      final semantics = tester.ensureSemantics();
      Future<Iterable<String>> news({required bool streaming}) async {
        await tester.pumpWidget(
          _host(
            Arrival(
              isNew: () => true,
              child: _message(
                '**Two** checks\n\n- `build`',
                streaming: streaming,
              ),
            ),
          ),
        );
        return [
          for (final node in _nodes(tester))
            if (node.flagsCollection.isLiveRegion) node.label,
        ];
      }

      expect(await news(streaming: true), isEmpty);
      expect(await news(streaming: false), ['Two checks\nbuild']);
      await tester.pumpWidget(const w.SizedBox());
      semantics.dispose();
    },
  );

  // behavior: Message.drawsMarkdown
  testWidgets(
    'it streams in with its cursor at the end, and what has come stays',
    (tester) async {
      Future<void> show(String content) =>
          tester.pumpWidget(_host(_message(content, streaming: true)));

      /// The texts that hold a cursor, the one widget in a text.
      List<String> cursors() => [
        for (final text in tester.widgetList<w.RichText>(
          find.byType(w.RichText),
        ))
          if (text.text.toPlainText().endsWith('\uFFFC'))
            text.text.toPlainText(includePlaceholders: false),
      ];
      await show('# Plan\n\n- Read the **first');
      final heading = tester.renderObject(
        find.text('Plan', findRichText: true),
      );
      // A mark that is still open is text.
      expect(cursors(), ['Read the **first']);
      await show('# Plan\n\n- Read the **first** file\n- Then the second');
      expect(cursors(), ['Then the second']);
      await show('# Plan\n\n```ts\nconst');
      expect(cursors(), [''], reason: 'a line of its own after code');
      expect(
        tester.renderObject(find.text('Plan', findRichText: true)),
        same(heading),
      );
      await tester.pumpWidget(const w.SizedBox());
    },
  );

  // behavior: Message.selectsText
  testWidgets('a selection goes over its blocks, each on a line of its own', (
    tester,
  ) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          copied = (call.arguments as Map)['text'] as String?;
        }
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );
    await tester.pumpWidget(
      _host(_message('# Plan\n\nRead **it**.\n\n1. Then\n2. Done')),
    );
    final first = tester.getRect(find.text('Plan', findRichText: true));
    final last = tester.getRect(find.text('Done', findRichText: true));
    final pointer = await tester.startGesture(
      first.topLeft + const w.Offset(1, 4),
      kind: PointerDeviceKind.mouse,
    );
    await tester.pump();
    await pointer.moveTo(first.center);
    await tester.pump();
    await pointer.moveTo(last.bottomRight - const w.Offset(1, 4));
    await tester.pump();
    await pointer.up();
    await tester.pump();
    final modifier = defaultTargetPlatform == TargetPlatform.macOS
        ? LogicalKeyboardKey.metaLeft
        : LogicalKeyboardKey.controlLeft;
    await tester.sendKeyDownEvent(modifier);
    await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
    await tester.sendKeyUpEvent(modifier);
    await tester.pump();
    expect(copied, 'Plan\nRead it.\nThen\nDone');
  }, variant: TargetPlatformVariant.desktop());
}
