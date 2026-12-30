import 'dart:convert';
import 'dart:io';
import 'dart:ui' show PointerDeviceKind;

import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/code_block.dart' show codeTokens;
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

w.Widget _host(w.Widget child) => w.WidgetsApp(
  color: const w.Color(0xff000000),
  pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: AcmeTheme(
    brightness: w.Brightness.light,
    child: w.Align(alignment: w.Alignment.topCenter, child: child),
  ),
);

/// What is copied after the pointer is dragged from the start of [text] to its end.
Future<String?> _selected(WidgetTester tester, Finder text) async {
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
  final area = tester.getRect(text);
  final pointer = await tester.startGesture(
    area.topLeft + const w.Offset(1, 4),
    kind: PointerDeviceKind.mouse,
  );
  await tester.pump();
  await pointer.moveTo(area.center);
  await tester.pump();
  await pointer.moveTo(area.bottomRight - const w.Offset(1, 4));
  await tester.pump();
  await pointer.up();
  await tester.pump();
  final apple = defaultTargetPlatform == TargetPlatform.macOS;
  final modifier = apple
      ? LogicalKeyboardKey.metaLeft
      : LogicalKeyboardKey.controlLeft;
  await tester.sendKeyDownEvent(modifier);
  await tester.sendKeyEvent(LogicalKeyboardKey.keyC);
  await tester.sendKeyUpEvent(modifier);
  await tester.pump();
  return copied;
}

void main() {
  // behavior: CodeBlock.highlightsCode
  test(
    'the parts of code are found as in the cases every client is held to',
    () {
      final file = File('../../design/language-cases.json').readAsStringSync();
      final cases = (jsonDecode(file) as Map)['cases'] as List;
      for (final example in cases.cast<Map<String, dynamic>>()) {
        final code = example['code'] as String;
        expect(
          [
            for (final token in codeTokens(code, example['language'] as String))
              [token.kind.name, code.substring(token.start, token.end)],
          ],
          example['tokens'],
          reason: '${example['language']}: $code',
        );
      }
    },
  );

  // behavior: CodeBlock.selectsText
  testWidgets('the code is selected over its lines without their numbers', (
    tester,
  ) async {
    const code = 'let a = 1\nlet b = 2';
    await tester.pumpWidget(
      _host(const CodeBlock(code: code, language: 'js', showLineNumbers: true)),
    );
    final text = find.textContaining('let a', findRichText: true);
    expect(await _selected(tester, text), code);
  }, variant: TargetPlatformVariant.desktop());

  // behavior: Message.selectsText
  testWidgets('the text of a message is selected', (tester) async {
    const text = 'Two of the checks failed.';
    await tester.pumpWidget(
      _host(const Message(role: MessageRole.assistant, content: text)),
    );
    expect(
      await _selected(tester, find.textContaining(text, findRichText: true)),
      text,
    );
  }, variant: TargetPlatformVariant.desktop());
}
