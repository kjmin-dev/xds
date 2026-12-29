import 'package:acme_ui/src/components.dart' as ui;
import 'package:acme_ui/src/icon.dart' show parseSvgPath;
import 'package:acme_ui/src/navigation.dart' as nav;
import 'package:acme_ui/src/slider.dart' show snapSlider;
import 'package:acme_ui/src/pagination.dart' show clampPage, paginationEntries;
import 'package:acme_ui/tokens.dart';
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

Widget screen(Widget child) => WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, first, second) => builder(context),
  ),
  home: ui.AcmeTheme(
    input: Input.touch,
    child: Align(
      alignment: Alignment.topLeft,
      child: SizedBox(width: 340, child: child),
    ),
  ),
);

void main() {
  test('every icon in the contract has drawable paths', () {
    for (final icon in IconName.values) {
      for (final data in icon.paths) {
        expect(
          parseSvgPath(data).computeMetrics().isNotEmpty,
          isTrue,
          reason: icon.name,
        );
      }
    }
    expect(() => parseSvgPath('M0 0z 1'), throwsFormatException);
  });
  test('avatar initials use code points from the first two words', () {
    expect(ui.initials(' Ada  de la Mar '), 'AD');
    expect(ui.initials('Ada'), 'A');
    expect(ui.initials(''), '');
    expect(ui.initials('𐐨da Test', 1), '𐐀');
  });
  test('slider snaps to decimal steps within an uneven range', () {
    expect(snapSlider(0.30000000000000004, 0, 0.98, 0.1), .3);
    expect(snapSlider(0.98, 0, 0.98, 0.1), .9);
    expect(snapSlider(-4.2, -.25, .8, .2), -.25);
  });
  testWidgets(
    'tapping and keyboard activation respect loading and disabled states',
    (tester) async {
      var presses = 0;
      await tester.pumpWidget(
        screen(
          Column(
            children: [
              ui.Button(label: 'Save', onPressed: () => presses++),
              ui.IconButton(
                icon: IconName.x,
                label: 'Close',
                loading: true,
                onPressed: () => presses++,
              ),
              ui.Button(
                label: 'Disabled',
                disabled: true,
                onPressed: () => presses++,
              ),
            ],
          ),
        ),
      );
      await tester.tap(find.text('Save'));
      await tester.tap(find.byType(ui.IconButton));
      await tester.tap(find.text('Disabled'));
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(presses, 2);
    },
  );
  testWidgets('a field preserves the owner value and enforces its length', (
    tester,
  ) async {
    final edits = <String>[];
    await tester.pumpWidget(
      screen(
        ui.TextField(
          label: 'Account',
          value: 'old',
          maxLength: 4,
          onChanged: edits.add,
        ),
      ),
    );
    await tester.enterText(find.byType(EditableText), 'abcdef');
    await tester.pump();
    expect(edits.last, 'abcd');
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      'old',
    );
    String value = 'a';
    await tester.pumpWidget(
      screen(
        StatefulBuilder(
          builder: (context, setState) => ui.TextField(
            label: 'Account',
            value: value,
            maxLength: 4,
            onChanged: (newValue) => setState(() => value = newValue),
          ),
        ),
      ),
    );
    await tester.enterText(find.byType(EditableText), 'abcd');
    await tester.pump();
    expect(value, 'abcd');
    expect(find.text('4/4'), findsOneWidget);
  });
  testWidgets('touch editing selects a word and opens the clipboard menu', (
    tester,
  ) async {
    await tester.pumpWidget(
      screen(
        ui.TextField(label: 'Notes', value: 'Alpha Beta', onChanged: (_) {}),
      ),
    );
    final field = find.byType(EditableText);
    final point = tester.getTopLeft(field) + const Offset(10, 12);
    await tester.tapAt(point);
    await tester.pump();
    expect(tester.widget<EditableText>(field).focusNode.hasFocus, isTrue);
    await tester.startGesture(point).then((gesture) async {
      await tester.pump(const Duration(seconds: 1));
      await gesture.up();
    });
    await tester.pump();
    final value = tester.widget<EditableText>(field).controller.value;
    expect(value.selection.textInside(value.text), 'Alpha');
    expect(find.text('Copy'), findsOneWidget);
  });
  testWidgets('progress and scrolling tabs expose valid roles', (tester) async {
    for (final fullWidth in [false, true]) {
      await tester.pumpWidget(
        screen(
          Column(
            children: [
              const ui.ProgressBar(label: 'Upload', value: .25),
              ui.Tabs(
                label: 'Folders',
                items: const [
                  ui.ChoiceOption('one', 'One'),
                  ui.ChoiceOption('two', 'Two'),
                ],
                value: 'one',
                onChanged: (_) {},
                fullWidth: fullWidth,
              ),
            ],
          ),
        ),
      );
      expect(tester.takeException(), isNull);
      expect(tester.getSemantics(find.bySemanticsLabel('Upload')).value, '25%');
      expect(tester.getSemantics(find.bySemanticsLabel('Two')).label, 'Two');
    }
  });
  testWidgets('radio, checkbox and switch report the requested selection', (
    tester,
  ) async {
    final seen = <Object>[];
    await tester.pumpWidget(
      screen(
        Column(
          children: [
            ui.RadioGroup(
              label: 'Choice',
              options: const [
                ui.ChoiceOption(1, 'One'),
                ui.ChoiceOption(2, 'Two'),
              ],
              value: 1,
              onChanged: seen.add,
            ),
            ui.Checkbox(label: 'Agree', checked: false, onChanged: seen.add),
            ui.Switch(label: 'Muted', checked: true, onChanged: seen.add),
          ],
        ),
      ),
    );
    for (final label in ['Two', 'Agree', 'Muted']) {
      await tester.tap(find.text(label));
      await tester.pump();
    }
    expect(seen, [2, true, false]);
  });
  // behavior: Checkbox.showsMixed
  testWidgets(
    'an indeterminate checkbox is mixed, shows a dash and reports a press',
    (tester) async {
      final semantics = tester.ensureSemantics();
      final seen = <bool>[];
      await tester.pumpWidget(
        screen(
          ui.Checkbox(
            label: 'All',
            checked: false,
            indeterminate: true,
            onChanged: seen.add,
          ),
        ),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('All')),
        isSemantics(
          label: 'All',
          hasCheckedState: true,
          isChecked: false,
          isCheckStateMixed: true,
        ),
      );
      final mark = tester.widget<ui.Icon>(find.byType(ui.Icon));
      expect(mark.name, IconName.minus);
      expect(mark.color, defaultTheme.light.checkboxMark);
      await tester.tap(find.text('All'));
      expect(seen, [true]);
      semantics.dispose();
    },
  );
  testWidgets(
    'radio arrows skip disabled options and select the next enabled one',
    (tester) async {
      int selected = 1;
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            builder: (context, setState) => ui.RadioGroup(
              label: 'Projects',
              options: const [
                ui.ChoiceOption(1, 'One'),
                ui.ChoiceOption(2, 'Two', disabled: true),
                ui.ChoiceOption(3, 'Three'),
              ],
              value: selected,
              onChanged: (v) => setState(() => selected = v),
            ),
          ),
        ),
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      expect(selected, 3);
    },
  );
  testWidgets('slider follows RTL tap direction and its nearest step', (
    tester,
  ) async {
    double? received;
    await tester.pumpWidget(
      screen(
        Directionality(
          textDirection: TextDirection.rtl,
          child: ui.Slider(
            label: 'Speed',
            value: 0,
            min: 0,
            max: 1,
            step: .2,
            onChanged: (x) => received = x,
          ),
        ),
      ),
    );
    final slider = find.byType(ui.Slider);
    final origin = tester.getTopLeft(slider);
    await tester.tapAt(origin + Offset(1, tester.getSize(slider).height - 12));
    expect(received, 1);
  });
  testWidgets('an accordion replaces or extends the controlled open items', (
    tester,
  ) async {
    Set<String> opened = {'a'};
    Future<void> show(bool multiple) async {
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            builder: (context, setState) => ui.Accordion(
              items: const [
                ui.AccordionItem('a', 'First', content: Text('A body')),
                ui.AccordionItem('b', 'Second', content: Text('B body')),
              ],
              expanded: opened,
              onChanged: (next) => setState(() => opened = next),
              multiple: multiple,
            ),
          ),
        ),
      );
    }

    await show(false);
    await tester.tap(find.text('Second'));
    await tester.pumpAndSettle();
    expect(opened, {'b'});
    expect(find.text('A body'), findsNothing);
    await show(true);
    await tester.tap(find.text('First'));
    await tester.pumpAndSettle();
    expect(opened, {'a', 'b'});
  });

  testWidgets(
    'text field preserves valid IME composing range and aligns multiline placeholder to top',
    (tester) async {
      var value = '한';
      late StateSetter update;
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return ui.TextField(
                label: 'Korean',
                value: value,
                onChanged: (next) => setState(() => value = next),
              );
            },
          ),
        ),
      );
      final editable = tester.widget<EditableText>(find.byType(EditableText));
      editable.controller.value = const TextEditingValue(
        text: '한',
        selection: TextSelection.collapsed(offset: 1),
        composing: TextRange(start: 0, end: 1),
      );
      // Matching rebuild keeps composing intact.
      update(() {});
      await tester.pump();
      expect(
        editable.controller.value.composing,
        const TextRange(start: 0, end: 1),
      );

      // Transformed update where composing still fits keeps composing.
      update(() => value = '하');
      await tester.pump();
      expect(editable.controller.value.text, '하');
      expect(
        editable.controller.value.composing,
        const TextRange(start: 0, end: 1),
      );

      // Truncated update where composing no longer fits clears composing safely.
      editable.controller.value = const TextEditingValue(
        text: '한글입',
        selection: TextSelection.collapsed(offset: 3),
        composing: TextRange(start: 2, end: 3),
      );
      update(() => value = '한');
      await tester.pump();
      expect(editable.controller.value.text, '한');
      expect(editable.controller.value.composing, TextRange.empty);

      // Multiline placeholder aligns to the top of the editable field (line 1).
      await tester.pumpWidget(
        screen(
          ui.TextField(
            label: 'Bio',
            value: '',
            placeholder: 'Tell us about yourself',
            multiline: true,
            rows: 4,
            onChanged: (_) {},
          ),
        ),
      );
      final fieldTop = tester.getTopLeft(find.byType(EditableText)).dy;
      final placeholderTop = tester
          .getTopLeft(find.text('Tell us about yourself'))
          .dy;
      expect((placeholderTop - fieldTop).abs(), lessThanOrEqualTo(2));
    },
  );

  testWidgets(
    'icon buttons center inside minTarget while switch stays start-aligned',
    (tester) async {
      await tester.pumpWidget(
        screen(
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  ui.IconButton(
                    icon: IconName.x,
                    label: 'Dismiss',
                    size: ui.ControlSize.sm,
                    onPressed: () {},
                  ),
                ],
              ),
              ui.Switch(label: 'Alerts', checked: true, onChanged: (_) {}),
            ],
          ),
        ),
      );
      final iconButton = find.byType(ui.IconButton);
      final visualBox = find
          .descendant(of: iconButton, matching: find.byType(Container))
          .first;
      expect(
        tester.getCenter(visualBox).dx,
        moreOrLessEquals(tester.getCenter(iconButton).dx),
      );
      expect(
        tester.getCenter(visualBox).dy,
        moreOrLessEquals(tester.getCenter(iconButton).dy),
      );
      final sw = find.byType(ui.Switch);
      final switchRow = find.descendant(of: sw, matching: find.byType(Row));
      expect(tester.getTopLeft(switchRow).dx, tester.getTopLeft(sw).dx);
    },
  );

  testWidgets(
    'tabs support Left/Right/Home/End navigation skipping disabled tabs and styling them disabled',
    (tester) async {
      var selected = 'one';
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            builder: (context, setState) => ui.Tabs(
              label: 'Sections',
              items: const [
                ui.ChoiceOption('one', 'One'),
                ui.ChoiceOption('two', 'Two', disabled: true),
                ui.ChoiceOption('three', 'Three'),
                ui.ChoiceOption('four', 'Four'),
              ],
              value: selected,
              onChanged: (next) => setState(() => selected = next),
            ),
          ),
        ),
      );
      final disabledText = tester.widget<Text>(find.text('Two'));
      expect(disabledText.style?.color, defaultTheme.light.textDisabled);

      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      expect(selected, 'three');
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pump();
      expect(selected, 'four');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      expect(selected, 'one');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pump();
      expect(selected, 'four');
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.pump();
      expect(selected, 'one');
    },
  );

  testWidgets(
    'segmented control, banner, avatar stack, icon, and tab bar accessibility contracts hold',
    (tester) async {
      await tester.pumpWidget(
        screen(
          Column(
            children: [
              ui.SegmentedControl(
                label: 'Density',
                options: const [
                  ui.ChoiceOption('a', 'Compact'),
                  ui.ChoiceOption('b', 'Wide', disabled: true),
                ],
                value: 'a',
                onChanged: (_) {},
              ),
              const ui.Banner(message: 'Info note', tone: ui.BannerTone.info),
              const ui.Banner(
                message: 'Check disk',
                tone: ui.BannerTone.warning,
              ),
              const ui.AvatarStack(
                people: [
                  ui.AvatarPerson('Ada'),
                  ui.AvatarPerson('Grace'),
                  ui.AvatarPerson('Alan'),
                ],
                max: 1,
              ),
              const ui.Icon(IconName.star),
              nav.TabBar(
                label: 'Main navigation',
                items: const [
                  nav.TabBarItem(
                    value: 'home',
                    label: 'Home',
                    icon: IconName.house,
                  ),
                  nav.TabBarItem(
                    value: 'search',
                    label: 'Search',
                    icon: IconName.search,
                  ),
                ],
                value: 'home',
                onChanged: (_) {},
              ),
            ],
          ),
        ),
      );
      expect(find.bySemanticsLabel('Density'), findsOneWidget);
      expect(
        tester.widget<Text>(find.text('Wide')).style?.color,
        defaultTheme.light.textDisabled,
      );
      final banners = tester.widgetList<Semantics>(
        find.descendant(
          of: find.byType(ui.Banner),
          matching: find.byWidgetPredicate(
            (w) => w is Semantics && w.container,
          ),
        ),
      );
      expect(banners.first.properties.liveRegion, isFalse);
      expect(banners.last.properties.liveRegion, isTrue);
      final mark = tester.widget<Text>(find.text('i'));
      expect(mark.textScaler, TextScaler.noScaling);
      final extra = tester.widget<Text>(find.text('+2'));
      expect(extra.textScaler, TextScaler.noScaling);
      expect(extra.maxLines, 1);
      final decorativeIcon = find.byWidgetPredicate(
        (w) => w is ui.Icon && w.name == IconName.star,
      );
      expect(
        find.descendant(of: decorativeIcon, matching: find.byType(Semantics)),
        findsNothing,
      );
      expect(find.bySemanticsLabel('Main navigation'), findsOneWidget);
      final tabIcons = tester
          .widgetList<ui.Icon>(
            find.descendant(
              of: find.byType(nav.TabBar<String>),
              matching: find.byType(ui.Icon),
            ),
          )
          .toList();
      expect(tabIcons[0].filled, isTrue);
      expect(tabIcons[1].filled, isFalse);
    },
  );
  testWidgets(
    'a link is pressed, tells its state and takes the type of the text around it',
    (tester) async {
      final semantics = tester.ensureSemantics();
      final colors = defaultTheme.light;
      var presses = 0;
      void press() => presses++;
      await tester.pumpWidget(
        screen(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ui.Link(label: 'Terms', onPressed: press),
              ui.Link(label: 'Site', external: true, onPressed: press),
              ui.Link(label: 'Gone', disabled: true, onPressed: press),
              DefaultTextStyle.merge(
                style: defaultTheme.typography.footnote,
                child: Text.rich(
                  TextSpan(
                    children: [
                      const TextSpan(text: 'Read the '),
                      ui.Link(label: 'policy', onPressed: press).span,
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      );
      Finder link(String label) =>
          find.byWidgetPredicate((w) => w is ui.Link && w.label == label);
      // The label is the first span of the link's paragraph; the icon, if any, follows it.
      TextStyle style(String label) {
        final paragraph = tester.widget<Text>(
          find.descendant(of: link(label), matching: find.byType(Text)),
        );
        return (paragraph.textSpan! as TextSpan).children!.first.style!;
      }

      Iterable<ui.Icon> icons(String label) => tester.widgetList<ui.Icon>(
        find.descendant(of: link(label), matching: find.byType(ui.Icon)),
      );

      expect(style('Terms').color, colors.linkText);
      expect(style('Terms').decoration, TextDecoration.underline);
      expect(style('Terms').fontSize, defaultTheme.typography.body.fontSize);
      expect(style('Gone').color, colors.linkDisabledText);
      expect(style('Gone').decoration, TextDecoration.underline);
      expect(
        style('policy').fontSize,
        defaultTheme.typography.footnote.fontSize,
      );
      expect(icons('Terms'), isEmpty);
      final external = icons('Site').single;
      expect(external.name, IconName.externalLink);
      expect(external.size, ui.IconSize.sm);
      expect(external.label, isNull);

      expect(
        tester.getSemantics(link('Terms')),
        isSemantics(
          isLink: true,
          label: 'Terms',
          hasEnabledState: true,
          isEnabled: true,
          isFocusable: true,
          hasTapAction: true,
        ),
      );
      expect(
        tester.getSemantics(link('Site')),
        isSemantics(isLink: true, label: 'Site'),
      );
      expect(
        tester.getSemantics(link('Gone')),
        isSemantics(
          isLink: true,
          label: 'Gone',
          hasEnabledState: true,
          isEnabled: false,
          isFocusable: false,
          hasTapAction: false,
        ),
      );

      // A test starts in touch mode, where Flutter shows no hover; a mouse is in traditional.
      FocusManager.instance.highlightStrategy =
          FocusHighlightStrategy.alwaysTraditional;
      addTearDown(
        () => FocusManager.instance.highlightStrategy =
            FocusHighlightStrategy.automatic,
      );
      final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
      await mouse.addPointer(location: Offset.zero);
      addTearDown(mouse.removePointer);
      await mouse.moveTo(tester.getCenter(link('Terms')));
      await tester.pump();
      expect(style('Terms').color, colors.linkTextHover);
      await mouse.moveTo(tester.getCenter(link('Gone')));
      await tester.pump();
      expect(style('Terms').color, colors.linkText);
      expect(style('Gone').color, colors.linkDisabledText);

      final touch = await tester.startGesture(tester.getCenter(link('Terms')));
      await tester.pump();
      expect(style('Terms').color, colors.linkTextPressed);
      await touch.up();
      await tester.pump();
      expect(presses, 1);

      await tester.tap(link('Site'));
      await tester.tap(link('Gone'));
      await tester.tap(link('policy'));
      expect(presses, 3);

      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(presses, 4);
      semantics.dispose();
    },
  );
  testWidgets(
    'a breadcrumb names its trail and links every place but the current one',
    (tester) async {
      final semantics = tester.ensureSemantics();
      final pressed = <String>[];
      await tester.pumpWidget(
        screen(
          ui.Breadcrumb(
            items: [
              ui.BreadcrumbItem(
                label: 'Home',
                onPressed: () => pressed.add('Home'),
              ),
              ui.BreadcrumbItem(
                label: 'Projects',
                onPressed: () => pressed.add('Projects'),
              ),
              const ui.BreadcrumbItem.current(label: 'Website redesign'),
            ],
          ),
        ),
      );
      expect(
        tester.getSemantics(find.byType(ui.Breadcrumb)),
        isSemantics(label: 'Breadcrumb'),
      );
      expect(find.byType(ui.Link), findsNWidgets(2));
      expect(
        find.descendant(
          of: find.byType(ui.Link),
          matching: find.text('Website redesign'),
        ),
        findsNothing,
      );
      final current = tester.widget<Text>(find.text('Website redesign'));
      expect(current.style?.color, defaultTheme.light.breadcrumbCurrent);
      final chevrons = tester.widgetList<ui.Icon>(find.byType(ui.Icon));
      expect(chevrons, hasLength(2));
      expect(chevrons.every((icon) => icon.directional), isTrue);
      await tester.tap(find.text('Projects'));
      expect(pressed, ['Projects']);
      semantics.dispose();
    },
  );
  test(
    'a pagination shows five pages at most and no gap for a single page',
    () {
      expect(paginationEntries(3, 5), [1, 2, 3, 4, 5]);
      expect(paginationEntries(4, 12), [1, null, 4, null, 12]);
      expect(paginationEntries(40, 12), [1, null, 10, 11, 12]);
      expect(clampPage(40, 12), 12);
      expect(clampPage(3, 0), 1);
      for (var count = 1; count <= 30; count++) {
        for (var page = 1; page <= count; page++) {
          final entries = paginationEntries(page, count);
          expect(entries.length, lessThanOrEqualTo(5));
          expect(entries, contains(page));
          for (var index = 1; index < entries.length - 1; index++) {
            if (entries[index] != null) continue;
            expect(entries[index + 1]! - entries[index - 1]!, greaterThan(2));
          }
        }
      }
    },
  );

  testWidgets(
    'a pagination names its steps, marks the page shown, and stays on the last page',
    (tester) async {
      final semantics = tester.ensureSemantics();
      var value = 11;
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            builder: (context, setState) => ui.Pagination(
              count: 12,
              value: value,
              onChanged: (next) => setState(() => value = next),
            ),
          ),
        ),
      );
      expect(
        tester.getSemantics(find.byType(ui.Pagination)),
        isSemantics(label: 'Pagination'),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('11')),
        isSemantics(isButton: true, isSelected: true),
      );
      await tester.tap(find.bySemanticsLabel('Next page'));
      await tester.pump();
      expect(value, 12);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Next page')),
        isSemantics(isButton: true, hasEnabledState: true, isEnabled: false),
      );
      await tester.tap(find.bySemanticsLabel('Next page'));
      await tester.pump();
      expect(value, 12);
      await tester.tap(find.text('1'));
      await tester.pump();
      expect(value, 1);
      semantics.dispose();
    },
  );
}
