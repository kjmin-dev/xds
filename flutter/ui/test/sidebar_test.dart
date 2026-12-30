import 'package:acme_ui/acme_ui.dart';
import 'package:flutter_test/flutter_test.dart';

const _sections = [
  SidebarSection(
    items: [SidebarItem(value: 'home', label: 'Home', icon: IconName.house)],
  ),
  SidebarSection(
    title: 'Library',
    items: [
      SidebarItem(
        value: 'saved',
        label: 'Saved',
        icon: IconName.bookmark,
        count: 128,
      ),
      SidebarItem(
        value: 'people',
        label: 'People',
        icon: IconName.users,
        count: 3,
      ),
    ],
  ),
];

final _sizes = defaultTheme.touch;

Widget _host(
  Widget child, {
  Key? key,
  TextDirection direction = TextDirection.ltr,
}) => WidgetsApp(
  key: key,
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  builder: (_, navigator) => Directionality(
    textDirection: direction,
    child: AcmeTheme(
      input: Input.touch,
      motion: MotionPreference.reduced,
      brightness: Brightness.light,
      child: navigator!,
    ),
  ),
  home: child,
);

Widget _sidebar({
  String value = 'home',
  bool collapsed = false,
  ValueChanged<String>? onChanged,
  List<SidebarSection<String>> sections = _sections,
  Widget? header,
  Widget? footer,
}) => Sidebar<String>(
  label: 'Main',
  sections: sections,
  value: value,
  onChanged: onChanged ?? (_) {},
  collapsed: collapsed,
  header: header,
  footer: footer,
);

final _main = find.byType(Sidebar<String>);

void main() {
  // behavior: Sidebar.saysCurrent
  testWidgets('the current place says it is selected, and no other does', (
    tester,
  ) async {
    final asked = <String>[];
    var value = 'saved';
    late StateSetter update;
    await tester.pumpWidget(
      _host(
        StatefulBuilder(
          builder: (_, setState) {
            update = setState;
            return Align(
              child: _sidebar(value: value, onChanged: asked.add),
            );
          },
        ),
      ),
    );
    void says(Map<String, bool> places) {
      for (final MapEntry(key: label, value: selected) in places.entries) {
        expect(
          tester.getSemantics(find.bySemanticsLabel(label)),
          isSemantics(
            label: label,
            isButton: true,
            isSelected: selected,
            hasTapAction: true,
          ),
        );
      }
    }

    says({'Home': false, 'Saved, 99+': true, 'People, 3': false});
    expect(
      tester.getSemantics(find.text('Library')),
      isSemantics(label: 'Library', isHeader: true),
    );
    expect(find.bySemanticsLabel('Main'), findsOneWidget);

    // A press asks for a place, and the app decides.
    await tester.tap(find.text('People'));
    await tester.pump();
    expect(asked, ['people']);
    says({'Home': false, 'Saved, 99+': true, 'People, 3': false});
    update(() => value = 'people');
    await tester.pump();
    says({'Home': false, 'Saved, 99+': false, 'People, 3': true});
  });

  // behavior: Sidebar.keepsNamesCollapsed
  testWidgets('a collapsed sidebar shows no words and keeps the name of each '
      'place', (tester) async {
    await tester.pumpWidget(
      _host(Align(child: _sidebar(value: 'saved', collapsed: true))),
    );
    expect(
      find.descendant(of: _main, matching: find.byType(Text)),
      findsNothing,
    );
    for (final (label, selected) in [
      ('Home', false),
      ('Saved', true),
      ('People', false),
    ]) {
      expect(
        tester.getSemantics(find.bySemanticsLabel(label)),
        isSemantics(label: label, isButton: true, isSelected: selected),
      );
    }
    expect(tester.getSize(_main).width, _sizes.sidebarRail);
  });

  // behavior: Sidebar.keepsEdgesInView
  testWidgets('the places scroll under a header and a footer that stay', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        Align(
          alignment: AlignmentDirectional.topStart,
          child: SizedBox(
            height: 400,
            child: _sidebar(
              sections: [
                SidebarSection(
                  items: [
                    for (var i = 0; i < 30; i++)
                      SidebarItem(
                        value: '$i',
                        label: 'Place $i',
                        icon: IconName.house,
                      ),
                  ],
                ),
              ],
              header: const Text('Acme'),
              footer: const Text('Ada'),
            ),
          ),
        ),
      ),
    );
    List<Rect> edges() => [
      for (final text in ['Acme', 'Ada']) tester.getRect(find.text(text)),
    ];
    final before = edges();
    expect(before.last.bottom, lessThanOrEqualTo(400));
    await tester.scrollUntilVisible(
      find.text('Place 29'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pumpAndSettle();
    expect(
      tester.getRect(find.text('Place 29')).bottom,
      lessThanOrEqualTo(before.last.top),
    );
    expect(tester.getRect(find.text('Place 0')).bottom, lessThan(0));
    expect(edges(), before);
  });

  // behavior: Sidebar.fitsShell
  testWidgets('the slot of a shell is as wide as the sidebar in it', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(900, 600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const page = Key('page');
    for (final direction in TextDirection.values) {
      var collapsed = false;
      Widget? own;
      late StateSetter update;
      await tester.pumpWidget(
        _host(
          key: ValueKey(direction),
          direction: direction,
          StatefulBuilder(
            builder: (_, setState) {
              update = setState;
              return AppShell(
                // In a widget of the app's own, as an app has it.
                sidebar:
                    own ??
                    Builder(builder: (_) => _sidebar(collapsed: collapsed)),
                child: const SizedBox.expand(key: page),
              );
            },
          ),
        ),
      );
      Future<double> taken() async {
        await tester.pumpAndSettle();
        final content = tester.getSize(find.byKey(page)).width;
        return 900 - content - defaultTheme.space.s4 * 2;
      }

      expect(await taken(), _sizes.sidebar);
      expect(tester.getSize(_main).width, _sizes.sidebar);
      update(() => collapsed = true);
      expect(await taken(), _sizes.sidebarRail);
      expect(
        tester.getSize(find.bySemanticsLabel('Home')).height,
        _sizes.targetMin,
      );
      update(() => collapsed = false);
      expect(await taken(), _sizes.sidebar);
      update(() => collapsed = true);
      expect(await taken(), _sizes.sidebarRail);
      // One that takes the place of another, as with a key of its own.
      update(() => own = KeyedSubtree(child: _sidebar(collapsed: true)));
      expect(await taken(), _sizes.sidebarRail);
      // What an app lays out by hand has the room of an open sidebar.
      update(() => own = const Text('Places'));
      expect(await taken(), _sizes.sidebar);
    }
  });

  testWidgets('in the drawer of a compact shell it fills the drawer', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      _host(
        AppShell(
          sidebar: _sidebar(),
          drawerOpen: true,
          child: const SizedBox.expand(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final inside = _sizes.sidebar - defaultTheme.space.s4 * 2;
    expect(tester.getSize(_main).width, inside);
    expect(
      tester.getSize(find.bySemanticsLabel('Home')).width,
      inside - defaultTheme.focus.width * 2,
    );
  });

  testWidgets('every place is as high as the smallest target, and a page '
      'that scrolls may hold it', (tester) async {
    for (final collapsed in [false, true]) {
      await tester.pumpWidget(
        _host(
          SingleChildScrollView(
            child: Align(
              child: _sidebar(collapsed: collapsed, header: const Text('H')),
            ),
          ),
        ),
      );
      expect(tester.takeException(), isNull);
      for (final label
          in collapsed ? ['Home', 'Saved'] : ['Home', 'People, 3']) {
        expect(
          tester.getSize(find.bySemanticsLabel(label)).height,
          greaterThanOrEqualTo(_sizes.targetMin),
        );
      }
    }
  });
}
