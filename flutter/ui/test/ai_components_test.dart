import 'package:acme_ui/acme_ui.dart';
import 'package:flutter/gestures.dart'
    show PointerDeviceKind, PointerScrollEvent;
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/semantics.dart' show CustomSemanticsAction;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w show Text;
import 'package:flutter_test/flutter_test.dart';

Widget _host(
  Widget child, {
  Input input = Input.touch,
  MotionPreference? motion,
  TextDirection direction = TextDirection.ltr,
}) => WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: Directionality(
    textDirection: direction,
    child: AcmeTheme(
      input: input,
      motion: motion,
      brightness: Brightness.light,
      child: Align(
        alignment: Alignment.topCenter,
        child: SizedBox(width: 360, child: child),
      ),
    ),
  ),
);

/// Messages of different heights.
double _height(int number) => 40 + (number * 37 % 90);

/// A feed whose messages the test adds to, as an app does.
class _Feed extends StatefulWidget {
  const _Feed({
    super.key,
    this.count = 1000,
    this.atBottom,
    this.long = true,
    this.onAtBottomChanged,
    this.onJumpToLatest,
  });
  final int count;
  final bool long;
  final bool? atBottom;
  final ValueChanged<bool>? onAtBottomChanged;
  final VoidCallback? onJumpToLatest;
  @override
  State<_Feed> createState() => _FeedState();
}

class _FeedState extends State<_Feed> {
  late int count = widget.count;
  late bool? atBottom = widget.atBottom;
  int earlier = 0;

  /// What the newest message has grown by.
  double grown = 0;
  bool streaming = false;

  void change(VoidCallback edit) => setState(edit);

  Widget message(int index) {
    final number = index - earlier;
    return SizedBox(
      height: _height(number) + (index == count - 1 ? grown : 0),
      child: Text('Message $number'),
    );
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 400,
    child: Conversation(
      label: 'Feed',
      atBottom: atBottom,
      streaming: streaming,
      onAtBottomChanged: widget.onAtBottomChanged,
      onJumpToLatest: widget.onJumpToLatest,
      count: widget.long ? count : null,
      itemKey: widget.long ? (index) => '${index - earlier}' : null,
      renderItem: widget.long ? message : null,
      child: widget.long
          ? null
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [for (var i = 0; i < count; i++) message(i)],
            ),
    ),
  );
}

final _feedKey = GlobalKey<_FeedState>();
_FeedState get _feed => _feedKey.currentState!;

Finder _message(int number) =>
    find.text('Message $number', skipOffstage: false);
double _top(WidgetTester tester, int number) =>
    tester.getTopLeft(_message(number)).dy;

/// How far the lower edge of the newest message is from the lower edge of the feed, without the
/// feed's own padding.
double _endGap(WidgetTester tester, int number) =>
    tester.getRect(find.byType(Conversation)).bottom -
    defaultTheme.space.s4 -
    tester.getRect(_message(number)).bottom;

int get _built => find
    .textContaining(RegExp(r'^Message -?\d+$'), skipOffstage: false)
    .evaluate()
    .length;

Finder get _jump => find.text('Jump to latest');

Future<void> _wheel(WidgetTester tester, double by) async {
  await tester.sendEventToBinding(
    PointerScrollEvent(
      position: tester.getCenter(find.byType(Conversation)),
      scrollDelta: Offset(0, by),
    ),
  );
}

/// The number of a message whose top edge is in view, to follow through a change.
int _read(WidgetTester tester) {
  final view = tester.getRect(find.byType(Conversation));
  for (final element
      in find.textContaining(RegExp(r'^Message -?\d+$')).evaluate()) {
    final text = (element.widget as w.Text).data!;
    final rect = tester.getRect(find.byWidget(element.widget));
    if (rect.top >= view.top && rect.top < view.center.dy) {
      return int.parse(text.split(' ').last);
    }
  }
  throw StateError('no message in view');
}

void main() {
  group('Conversation', () {
    for (final long in [true, false]) {
      final kind = long ? 'long' : 'short';
      // behavior: Conversation.sticksToBottom
      testWidgets('keeps the end in view as messages come and grow ($kind)', (
        tester,
      ) async {
        await tester.pumpWidget(
          _host(_Feed(key: _feedKey, count: long ? 1000 : 20, long: long)),
        );
        await tester.pump();
        final first = _feed.count - 1;
        expect(_endGap(tester, first), moreOrLessEquals(0));
        for (final streaming in [false, true]) {
          _feed.change(() {
            _feed.streaming = streaming;
            _feed.count++;
          });
          await tester.pump();
          final newest = _feed.count - 1;
          for (final grown in [30.0, 250.0, 700.0]) {
            _feed.change(() => _feed.grown = grown);
            await tester.pump();
            final position = tester
                .state<ScrollableState>(find.byType(Scrollable).first)
                .position;
            expect(position.pixels, 0);
            // A spinner is under the newest message while more is coming.
            if (!streaming) {
              expect(_endGap(tester, newest), moreOrLessEquals(0));
            }
          }
          _feed.change(() => _feed.grown = 0);
          await tester.pump();
        }
        expect(_jump, findsNothing);
      });

      // behavior: Conversation.releasesOnScrollUp
      testWidgets('lets go as the reader scrolls up, in the middle of an '
          'answer ($kind)', (tester) async {
        final reported = <bool>[];
        await tester.pumpWidget(
          _host(
            _Feed(
              key: _feedKey,
              count: long ? 1000 : 20,
              long: long,
              onAtBottomChanged: reported.add,
            ),
          ),
        );
        _feed.change(() {
          _feed.streaming = true;
          _feed.grown = 100;
        });
        await tester.pump();
        expect(_jump, findsNothing);

        final finger = await tester.startGesture(
          tester.getCenter(find.byType(Conversation)),
        );
        await finger.moveBy(const Offset(0, 30));
        await tester.pump();
        await finger.moveBy(const Offset(0, 40));
        // In the same frame as the scroll.
        final before = _feed.count - 2;
        final top = _top(tester, before);
        _feed.change(() => _feed.grown = 180);
        await tester.pump();
        expect(_top(tester, before), moreOrLessEquals(top + 40));
        expect(_jump, findsOneWidget);
        expect(reported, [false]);
        await finger.up();
        await tester.pump(const Duration(seconds: 1));

        // Further growth, one message, a tall one and many: what is read stays.
        final read = _read(tester);
        final place = _top(tester, read);
        for (final change in <VoidCallback>[
          () => _feed.grown = 900,
          () => _feed.streaming = false,
          () => _feed.count++,
          () => _feed.grown = 2000,
          () => _feed.count += 60,
        ]) {
          _feed.change(change);
          await tester.pump();
          expect(_top(tester, read), moreOrLessEquals(place));
          await tester.pump();
          expect(_top(tester, read), moreOrLessEquals(place));
        }
        expect(reported, [false]);

        // Back at the end by hand, it follows again.
        for (var i = 0; i < 60; i++) {
          await _wheel(tester, 300);
          await tester.pump();
        }
        expect(reported, [false, true]);
        expect(_jump, findsNothing);
        _feed.change(() => _feed.count++);
        await tester.pump();
        expect(_endGap(tester, _feed.count - 1), moreOrLessEquals(0));
      });

      // behavior: Conversation.jumpsToLatest
      testWidgets('jumps to the newest message and follows again ($kind)', (
        tester,
      ) async {
        var jumps = 0;
        await tester.pumpWidget(
          _host(
            _Feed(
              key: _feedKey,
              count: long ? 1000 : 40,
              long: long,
              onJumpToLatest: () => jumps++,
            ),
          ),
        );
        for (final (far, streaming) in [
          (-150.0, false),
          (-4000.0, false),
          (-4000.0, true),
        ]) {
          _feed.change(() => _feed.streaming = streaming);
          await tester.pump();
          await _wheel(tester, far);
          await tester.pump();
          await tester.pump();
          expect(_jump, findsOneWidget);
          await tester.tap(_jump);
          await tester.pump();
          // More arrives on the way there.
          _feed.change(() => _feed.count++);
          await tester.pump(const Duration(seconds: 1));
          await tester.pump();
          final position = tester
              .state<ScrollableState>(find.byType(Scrollable).first)
              .position;
          expect(position.pixels, 0);
          expect(_jump, findsNothing);
          _feed.change(() {
            _feed.streaming = false;
            _feed.count++;
          });
          await tester.pump();
          expect(_endGap(tester, _feed.count - 1), moreOrLessEquals(0));
        }
        expect(jumps, 3);
      });
    }

    // behavior: Conversation.windowsLongFeed
    testWidgets('builds the messages near its view and keeps its place', (
      tester,
    ) async {
      await tester.pumpWidget(_host(_Feed(key: _feedKey)));
      expect(_message(999), findsOneWidget);
      expect(_built, lessThan(20));

      // Up through messages whose heights are not known until they are built.
      for (var i = 0; i < 40; i++) {
        final read = _read(tester);
        final top = _top(tester, read);
        await _wheel(tester, -200);
        await tester.pump();
        expect(_top(tester, read), moreOrLessEquals(top + 200));
        expect(_built, lessThan(25));
      }

      // Earlier messages come before those of the feed.
      final read = _read(tester);
      final top = _top(tester, read);
      _feed.change(() {
        _feed.earlier += 50;
        _feed.count += 50;
      });
      await tester.pump();
      expect(_top(tester, read), moreOrLessEquals(top));
    });

    testWidgets('takes earlier messages above the first one in view', (
      tester,
    ) async {
      await tester.pumpWidget(_host(_Feed(key: _feedKey, count: 30)));
      for (var i = 0; i < 20; i++) {
        await _wheel(tester, -400);
        await tester.pump();
      }
      final top = _top(tester, 0);
      expect(top, greaterThan(0));
      _feed.change(() {
        _feed.earlier = 10;
        _feed.count += 10;
      });
      await tester.pump();
      expect(_top(tester, 0), moreOrLessEquals(top));
      await _wheel(tester, -100);
      await tester.pump();
      expect(_message(-1), findsOneWidget);
    });

    testWidgets('builds nothing on the way of a jump from far away', (
      tester,
    ) async {
      final built = <int>{};
      await tester.pumpWidget(
        _host(
          SizedBox(
            height: 400,
            child: Conversation(
              label: 'Feed',
              count: 1000,
              renderItem: (index) {
                built.add(index);
                return SizedBox(height: 50, child: Text('$index'));
              },
            ),
          ),
        ),
      );
      for (var i = 0; i < 30; i++) {
        await _wheel(tester, -400);
        await tester.pump();
      }
      built.clear();
      await tester.tap(_jump);
      await tester.pumpAndSettle();
      expect(find.text('999'), findsOneWidget);
      expect(built.length, lessThan(60));
    });

    testWidgets('takes the word of the app for whether it follows', (
      tester,
    ) async {
      final reported = <bool>[];
      await tester.pumpWidget(
        _host(
          _Feed(
            key: _feedKey,
            atBottom: false,
            onAtBottomChanged: reported.add,
          ),
        ),
      );
      expect(_jump, findsOneWidget);
      // It does not follow, though it is at the bottom.
      final top = _top(tester, 998);
      _feed.change(() => _feed.count++);
      await tester.pumpAndSettle();
      expect(_top(tester, 998), moreOrLessEquals(top));
      expect(reported, [false]);

      _feed.change(() => _feed.atBottom = true);
      await tester.pumpAndSettle();
      expect(_jump, findsNothing);
      expect(_endGap(tester, 1000), moreOrLessEquals(0));
      expect(reported, [false, true]);

      // It follows, though it is scrolled away.
      await _wheel(tester, -300);
      await tester.pumpAndSettle();
      expect(reported, [false, true, false]);
      expect(_jump, findsNothing);
      _feed.change(() => _feed.count++);
      await tester.pumpAndSettle();
      expect(_endGap(tester, 1001), moreOrLessEquals(0));
    });

    testWidgets('starts a feed shorter than its height at the top', (
      tester,
    ) async {
      await tester.pumpWidget(_host(_Feed(key: _feedKey, count: 2)));
      expect(_top(tester, 0), moreOrLessEquals(defaultTheme.space.s4));
      expect(tester.getSize(find.byType(Conversation)).height, 400);
    });

    testWidgets('scrolls in itself inside a page that scrolls', (tester) async {
      await tester.pumpWidget(
        _host(
          SingleChildScrollView(
            child: Conversation(
              label: 'Feed',
              count: 1000,
              renderItem: (index) =>
                  SizedBox(height: 50, child: Text('Message $index')),
            ),
          ),
        ),
      );
      expect(tester.takeException(), isNull);
      expect(tester.getSize(find.byType(Conversation)).height, 600);
      expect(_built, lessThan(30));
    });

    testWidgets('gives the feed the focus the jump control had', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(_Feed(key: _feedKey), input: Input.pointer),
      );
      await _wheel(tester, -300);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(_jump, findsNothing);
      expect(FocusManager.instance.primaryFocus?.debugLabel, 'Conversation');
      // The page keys scroll it from there.
      await tester.sendKeyEvent(LogicalKeyboardKey.pageUp);
      await tester.pumpAndSettle();
      expect(_jump, findsOneWidget);
    });

    for (final long in [true, false]) {
      testWidgets('announces a message that comes, once it is whole, and not '
          'the feed (${long ? 'long' : 'short'})', (tester) async {
        final semantics = tester.ensureSemantics();
        var said = ['Hello', 'How are you?'];
        var streaming = false;
        late StateSetter update;
        Message message(int i) => Message(
          key: ValueKey(i),
          role: MessageRole.assistant,
          content: said[i],
          streaming: streaming && i == said.length - 1,
        );
        await tester.pumpWidget(
          _host(
            StatefulBuilder(
              builder: (context, setState) {
                update = setState;
                return Conversation(
                  label: 'Feed',
                  count: long ? said.length : null,
                  renderItem: long ? message : null,
                  child: long
                      ? null
                      : Column(
                          children: [
                            for (var i = 0; i < said.length; i++) message(i),
                          ],
                        ),
                );
              },
            ),
          ),
        );
        Matcher live(bool on) => isSemantics(isLiveRegion: on);
        expect(tester.getSemantics(find.text('Hello')), live(false));
        expect(tester.getSemantics(find.text('How are you?')), live(false));

        update(() {
          said = [...said, 'Fine'];
          streaming = true;
        });
        await tester.pump();
        final coming = find.textContaining('Fine');
        expect(tester.getSemantics(coming), live(false));
        update(() => streaming = false);
        await tester.pump();
        expect(tester.getSemantics(coming), live(true));
        expect(tester.getSemantics(find.text('Hello')), live(false));
        semantics.dispose();
      });
    }
  });

  group('Message', () {
    // behavior: Message.animatesStreaming
    testWidgets('has a cursor that pulses while more is coming, and is still '
        'when less motion was asked for', (tester) async {
      Future<List<double>> opacities(MotionPreference motion) async {
        await tester.pumpWidget(
          _host(
            const Message(
              role: MessageRole.assistant,
              content: 'Thinking',
              streaming: true,
            ),
            motion: motion,
          ),
        );
        final seen = <double>[];
        for (var i = 0; i < 6; i++) {
          await tester.pump(const Duration(milliseconds: 200));
          seen.add(
            tester
                .widget<FadeTransition>(find.byType(FadeTransition))
                .opacity
                .value,
          );
        }
        return seen;
      }

      final moving = await opacities(MotionPreference.standard);
      expect(moving.toSet().length, moving.length);
      expect(await opacities(MotionPreference.reduced), everyElement(1));
      await tester.pumpWidget(
        _host(const Message(role: MessageRole.assistant, content: 'Thinking')),
      );
      expect(find.byType(FadeTransition), findsNothing);
    });

    testWidgets('is headed by its author, or its role in the app language', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          Labels(
            value: const ComponentLabels(
              user: '사용자',
              assistant: '도우미',
              system: '시스템',
            ),
            child: Column(
              children: [
                for (final role in MessageRole.values)
                  Message(role: role, content: role.name),
                const Message(
                  role: MessageRole.user,
                  author: 'Mina',
                  content: 'x',
                ),
              ],
            ),
          ),
        ),
      );
      for (final name in ['사용자', '도우미', '시스템', 'Mina']) {
        expect(find.text(name), findsOneWidget);
        expect(
          tester.getSemantics(find.text(name)),
          isSemantics(isHeader: true),
        );
      }
    });
  });

  group('PromptInput', () {
    /// The app: it keeps what it is given, as [accept] leaves it.
    Widget prompt({
      Input input = Input.pointer,
      String value = '',
      String Function(String)? accept,
      List<String>? changes,
      List<String>? sent,
      List<(String, String)>? triggers,
      bool streaming = false,
    }) => _host(
      StatefulBuilder(
        builder: (context, setState) => PromptInput(
          label: 'Ask',
          value: value,
          streaming: streaming,
          onChanged: (next) {
            changes?.add(next);
            setState(() => value = accept == null ? next : accept(next));
          },
          onSubmit: sent?.add,
          onStop: () {},
          onTrigger: triggers == null
              ? null
              : (trigger, query) => triggers.add((trigger, query)),
        ),
      ),
      input: input,
    );
    TextEditingController text(WidgetTester tester) =>
        tester.widget<EditableText>(find.byType(EditableText)).controller;
    Future<void> put(WidgetTester tester, String text, int caret) async {
      await tester.showKeyboard(find.byType(EditableText));
      tester.testTextInput.updateEditingValue(
        TextEditingValue(
          text: text,
          selection: TextSelection.collapsed(offset: caret),
        ),
      );
      await tester.pump();
    }

    // behavior: PromptInput.entersText
    testWidgets('reports the whole text and keeps the caret', (tester) async {
      final changes = <String>[];
      await tester.pumpWidget(prompt(value: 'one three', changes: changes));
      await put(tester, 'one two three', 8);
      expect(changes, ['one two three']);
      expect(text(tester).selection.baseOffset, 8);
      // Several lines, and an app that gives back a text of its own.
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(
        prompt(changes: changes, accept: (text) => text.toUpperCase()),
      );
      await put(tester, 'a\nb c', 3);
      expect(changes.last, 'a\nb c');
      expect(text(tester).text, 'A\nB C');
      expect(text(tester).selection.baseOffset, 3);
    });

    // behavior: PromptInput.growsWithText
    testWidgets('grows from two lines to eight, then scrolls', (tester) async {
      await tester.pumpWidget(prompt());
      double height() => tester.getSize(find.byType(EditableText)).height;
      final line = height() / 2;
      for (final (lines, shown) in [(1, 2), (2, 2), (5, 5), (8, 8), (12, 8)]) {
        final value = List.filled(lines, 'x').join('\n');
        await put(tester, value, value.length);
        await tester.pump();
        expect(height(), moreOrLessEquals(shown * line, epsilon: 1));
      }
      expect(
        tester
            .state<ScrollableState>(
              find.descendant(
                of: find.byType(EditableText),
                matching: find.byType(Scrollable),
              ),
            )
            .position
            .maxScrollExtent,
        greaterThan(line * 3),
      );
    });

    // behavior: PromptInput.reportsTriggers
    testWidgets('reports a trigger at the start of the word before the caret', (
      tester,
    ) async {
      final triggers = <(String, String)>[];
      await tester.pumpWidget(prompt(triggers: triggers));
      for (final (text, caret, expected) in [
        ('/', 1, ('/', '')),
        ('/fi now', 3, ('/', 'fi')),
        ('see @mi and more', 7, ('@', 'mi')),
        ('see\n@mina', 9, ('@', 'mina')),
        // Not the end of the text, not in a word, and not once the word is over.
        ('hello @mina', 3, null),
        ('a@b.example', 11, null),
        ('/find it', 8, null),
      ]) {
        triggers.clear();
        await put(tester, text, caret);
        expect(triggers, [?expected], reason: '$text at $caret');
      }
    });

    // Enter is not the contract's behavior of touch clients, and this library has a pointer too.
    testWidgets('sends on Enter with a pointer, not on Shift+Enter nor while '
        'composing', (tester) async {
      final sent = <String>[];
      await tester.pumpWidget(prompt(sent: sent));
      Future<bool> enter() => tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.showKeyboard(find.byType(EditableText));
      // Nothing to send, and no line either.
      expect(await enter(), isTrue);
      expect(sent, isEmpty);

      await put(tester, 'hi', 2);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      // Left to the platform, which starts a line.
      expect(await enter(), isFalse);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      expect(sent, isEmpty);

      tester.testTextInput.updateEditingValue(
        const TextEditingValue(
          text: '안녕',
          selection: TextSelection.collapsed(offset: 2),
          composing: TextRange(start: 0, end: 2),
        ),
      );
      await tester.pump();
      expect(await enter(), isFalse);
      expect(sent, isEmpty);

      await put(tester, '안녕', 2);
      expect(await enter(), isTrue);
      expect(sent, ['안녕']);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyRepeatEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.enter);
      expect(sent, ['안녕', '안녕']);
    });

    testWidgets('leaves Enter to the text on touch and while it answers', (
      tester,
    ) async {
      final sent = <String>[];
      await tester.pumpWidget(
        prompt(sent: sent, value: 'hi', input: Input.touch),
      );
      await tester.showKeyboard(find.byType(EditableText));
      expect(await tester.sendKeyEvent(LogicalKeyboardKey.enter), isFalse);
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(prompt(sent: sent, value: 'hi', streaming: true));
      await tester.showKeyboard(find.byType(EditableText));
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(sent, isEmpty);
    });

    for (final input in Input.values) {
      testWidgets('names the choice of a model and reports it '
          '(${input.name})', (tester) async {
        final semantics = tester.ensureSemantics();
        final chosen = <String>[];
        await tester.pumpWidget(
          _host(
            Labels(
              value: const ComponentLabels(model: '모델'),
              child: PromptInput(
                label: 'Ask',
                value: '',
                models: const [
                  PromptOption(value: 's', label: 'Sonnet'),
                  PromptOption(value: 'o', label: 'Opus'),
                ],
                model: 's',
                onModelChanged: chosen.add,
              ),
            ),
            input: input,
          ),
        );
        expect(find.bySemanticsLabel('모델, Sonnet'), findsOneWidget);
        await tester.tap(find.text('Sonnet'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Opus'));
        await tester.pumpAndSettle();
        expect(chosen, ['o']);
        semantics.dispose();
      });
    }
  });

  group('Reasoning', () {
    // behavior: Reasoning.countsElapsed
    testWidgets('counts the seconds while it streams and keeps the last', (
      tester,
    ) async {
      var streaming = true;
      int? durationMs;
      late StateSetter update;
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return Reasoning(
                steps: const [],
                streaming: streaming,
                durationMs: durationMs,
              );
            },
          ),
          motion: MotionPreference.reduced,
        ),
      );
      expect(find.text('0s'), findsOneWidget);
      for (var second = 1; second <= 3; second++) {
        await tester.pump(const Duration(milliseconds: 999));
        expect(find.text('${second}s'), findsNothing);
        await tester.pump(const Duration(milliseconds: 1));
        expect(find.text('${second}s'), findsOneWidget);
      }
      update(() => streaming = false);
      await tester.pump();
      // No timer is left, or the count would go on.
      await tester.pump(const Duration(seconds: 5));
      expect(find.text('3s'), findsOneWidget);
      expect(tester.binding.transientCallbackCount, 0);

      update(() => streaming = true);
      await tester.pump();
      expect(find.text('0s'), findsOneWidget);
      update(() => durationMs = 1420);
      await tester.pump();
      await tester.pump(const Duration(seconds: 5));
      expect(find.text('1.4s'), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    });

    testWidgets('says its time and whether it is open as one control', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(
          const Reasoning(
            summary: 'Read two files',
            durationMs: 84,
            steps: [ReasoningStep(id: '1', label: 'Read', detail: 'a.json')],
          ),
        ),
      );
      final control = find.bySemanticsLabel('Reasoning, Read two files, 84ms');
      expect(
        tester.getSemantics(control),
        isSemantics(isButton: true, hasExpandedState: true, isExpanded: false),
      );
      tester.semantics.tap(
        find.semantics.byLabel('Reasoning, Read two files, 84ms'),
      );
      await tester.pump();
      expect(find.text('a.json'), findsOneWidget);
      semantics.dispose();
    });

    testWidgets('says the status of each step, in the app language', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(
          const Labels(
            value: ComponentLabels(
              statusPending: '대기',
              statusRunning: '실행 중',
              statusSuccess: '완료',
            ),
            child: Reasoning(
              defaultOpen: true,
              steps: [
                ReasoningStep(id: '1', label: 'Read', detail: 'a.json'),
                ReasoningStep(
                  id: '2',
                  label: 'Check',
                  status: ReasoningStepStatus.running,
                ),
                ReasoningStep(
                  id: '3',
                  label: 'Write',
                  status: ReasoningStepStatus.pending,
                ),
              ],
            ),
          ),
          motion: MotionPreference.reduced,
        ),
      );
      for (final step in ['Read, 완료, a.json', 'Check, 실행 중', 'Write, 대기']) {
        expect(find.bySemanticsLabel(step), findsOneWidget);
      }
      semantics.dispose();
    });
  });

  group('Sources', () {
    const items = [
      SourceItem(
        id: 'a',
        title: 'Design Tokens',
        domain: 'designtokens.org',
        snippet: 'A format for tokens.',
      ),
      SourceItem(id: 'b', title: 'Notes', url: 'https://example.com/notes'),
    ];
    final first = find.text('[1] designtokens.org');
    final snippet = find.text('A format for tokens.');

    Future<TestGesture> mouse(WidgetTester tester) async {
      final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
      await mouse.addPointer(location: const Offset(0, 599));
      addTearDown(mouse.removePointer);
      return mouse;
    }

    // behavior: Sources.previewsCitation
    testWidgets('previews a citation the pointer rests on, and still selects', (
      tester,
    ) async {
      final selected = <String>[];
      await tester.pumpWidget(
        _host(
          Sources(label: 'Sources', items: items, onSelect: selected.add),
          input: Input.pointer,
        ),
      );
      final pointer = await mouse(tester);
      // Passing over it does not open it.
      await pointer.moveTo(tester.getCenter(first));
      await tester.pump(const Duration(milliseconds: 50));
      await pointer.moveTo(const Offset(0, 599));
      await tester.pump(const Duration(seconds: 2));
      expect(snippet, findsNothing);

      await pointer.moveTo(tester.getCenter(first));
      await tester.pump(defaultTheme.motion.durationTooltipDelay);
      await tester.pump();
      expect(snippet, findsOneWidget);
      expect(find.text('Design Tokens'), findsOneWidget);
      expect(find.text('designtokens.org'), findsOneWidget);
      // It stays while the pointer is in it.
      await pointer.moveTo(tester.getCenter(snippet));
      await tester.pump(const Duration(seconds: 2));
      expect(snippet, findsOneWidget);
      // Escape closes it, wherever the focus is.
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(snippet, findsNothing);

      await pointer.moveTo(const Offset(0, 599));
      await tester.pump(const Duration(seconds: 1));
      await pointer.moveTo(tester.getCenter(first));
      await tester.pump(defaultTheme.motion.durationTooltipDelay);
      await tester.pump();
      expect(snippet, findsOneWidget);
      await tester.tap(first);
      expect(selected, ['a']);
      await pointer.moveTo(const Offset(0, 599));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(snippet, findsNothing);
    });

    // behavior: Sources.previewsCitation
    testWidgets('previews the citation that has the focus of the keyboard', (
      tester,
    ) async {
      final selected = <String>[];
      await tester.pumpWidget(
        _host(
          Sources(label: 'Sources', items: items, onSelect: selected.add),
          input: Input.pointer,
        ),
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.pump();
      expect(snippet, findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(selected, ['a']);
      // Neither a domain nor a snippet: nothing to preview.
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      expect(snippet, findsNothing);
      expect(find.text('Notes'), findsNothing);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(selected, ['a', 'b']);
    });

    // behavior: Sources.previewsCitation
    testWidgets('previews a citation in a sheet after a long press', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final selected = <String>[];
      await tester.pumpWidget(
        _host(Sources(label: 'Sources', items: items, onSelect: selected.add)),
      );
      await tester.tap(first);
      await tester.pumpAndSettle();
      expect(selected, ['a']);
      expect(snippet, findsNothing);

      Future<void> dismiss() async {
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(snippet, findsNothing);
      }

      await tester.longPress(first);
      await tester.pumpAndSettle();
      expect(snippet, findsOneWidget);
      expect(find.text('Design Tokens'), findsOneWidget);
      expect(selected, ['a']);
      await dismiss();

      // Without a long press, by the name of the action.
      tester.semantics.customAction(
        find.semantics.byLabel('1, Design Tokens, designtokens.org'),
        const CustomSemanticsAction(label: 'Preview'),
      );
      await tester.pumpAndSettle();
      expect(snippet, findsOneWidget);
      await dismiss();

      await tester.longPress(find.text('[2] Notes'));
      await tester.pumpAndSettle();
      expect(find.text('Notes'), findsNothing);
      semantics.dispose();
    });

    testWidgets('keeps a preview near the end of the line on screen, right to '
        'left', (tester) async {
      await tester.pumpWidget(
        _host(
          const Sources(label: 'Sources', items: items),
          input: Input.pointer,
          direction: TextDirection.rtl,
        ),
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.pump();
      final chip = tester.getRect(find.byType(Chip).first);
      expect(tester.getRect(snippet).right, lessThanOrEqualTo(chip.right));
      expect(tester.getRect(snippet).top, greaterThan(chip.bottom));
    });
  });

  testWidgets('the parts of a tool call and an approval are named in the app '
      'language', (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(
      _host(
        Labels(
          value: const ComponentLabels(
            statusPending: '대기 중',
            statusRunning: '실행 중',
            statusSuccess: '성공',
            statusError: '오류',
            toolInput: '입력',
            toolOutput: '출력',
            approved: '승인됨',
            rejected: '거부됨',
            edited: '수정됨',
            riskLow: '낮은 위험',
            riskMedium: '중간 위험',
            riskHigh: '높은 위험',
          ),
          child: SingleChildScrollView(
            child: Column(
              children: [
                for (final status in ToolCallStatus.values)
                  ToolCall(
                    name: status.name,
                    status: status,
                    input: 'a',
                    output: 'b',
                    defaultOpen: status == ToolCallStatus.success,
                  ),
                for (final (tone, status) in const [
                  (AgentApprovalTone.low, AgentApprovalStatus.pending),
                  (AgentApprovalTone.medium, AgentApprovalStatus.approved),
                  (AgentApprovalTone.high, AgentApprovalStatus.rejected),
                  (null, AgentApprovalStatus.edited),
                ])
                  AgentApproval(title: 'Go', tone: tone, status: status),
              ],
            ),
          ),
        ),
      ),
    );
    expect(find.text('대기 중'), findsNWidgets(2));
    for (final text in ['실행 중', '성공', '오류', '입력', '출력']) {
      expect(find.text(text), findsOneWidget);
    }
    for (final text in ['승인됨', '거부됨', '수정됨', '낮은 위험', '높은 위험']) {
      expect(find.text(text), findsOneWidget);
    }
    expect(find.text('중간 위험'), findsNWidgets(2));
    // A decision is announced, waiting for one is not.
    expect(
      tester.getSemantics(find.text('승인됨')),
      isSemantics(isLiveRegion: true),
    );
    expect(
      tester.getSemantics(find.text('대기 중').last),
      isSemantics(isLiveRegion: false),
    );
    expect(find.bySemanticsLabel('running, 실행 중'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('a diff keeps long line numbers on one line and marks a change '
      'across its width', (tester) async {
    await tester.pumpWidget(
      _host(
        const DiffView(
          label: 'Diff',
          lines: [
            DiffLine(
              type: DiffLineType.context,
              content: 'a',
              oldLine: 99999,
              newLine: 100001,
            ),
            DiffLine(type: DiffLineType.added, content: 'b', newLine: 100002),
          ],
        ),
      ),
    );
    final number = tester.renderObject<RenderParagraph>(find.text('100001'));
    expect(number.size.height, lessThan(30));
    final row = find
        .ancestor(of: find.text('b'), matching: find.byType(ColoredBox))
        .first;
    expect(
      tester.getSize(row).width,
      moreOrLessEquals(tester.getSize(find.byType(DiffView)).width, epsilon: 3),
    );
  });

  // behavior: DiffView.splitPairsChanges
  testWidgets('a split diff pairs what changed and keeps the rest level', (
    tester,
  ) async {
    const lines = [
      DiffLine(type: DiffLineType.removed, content: 'a'),
      DiffLine(type: DiffLineType.removed, content: 'b'),
      DiffLine(type: DiffLineType.added, content: 'c'),
      DiffLine(type: DiffLineType.context, content: 'd'),
      DiffLine(type: DiffLineType.added, content: 'e'),
      DiffLine(type: DiffLineType.removed, content: 'f'),
    ];
    expect(
      [
        for (final (left, right) in splitDiffRows(lines))
          (left?.content, right?.content),
      ],
      [('a', 'c'), ('b', null), ('d', 'd'), (null, 'e'), ('f', null)],
    );
    await tester.pumpWidget(
      _host(
        const DiffView(
          label: 'Diff',
          lines: lines,
          layout: DiffViewLayout.split,
        ),
      ),
    );
    final removed = tester.getTopLeft(find.text('a'));
    final added = tester.getTopLeft(find.text('c'));
    final middle = tester.getCenter(find.byType(DiffView)).dx;
    expect(removed.dy, added.dy);
    expect(removed.dx, lessThan(middle));
    expect(added.dx, greaterThan(middle));
  });
}
