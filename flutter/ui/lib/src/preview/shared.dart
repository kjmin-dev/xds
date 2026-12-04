import 'dart:convert';

import '../../acme_ui.dart';

/// The preview and its golden tests use the same offline picture on every host.
final specimenPicture = MemoryImage(
  base64Decode(
    'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAn0lEQVR42mNITvuYkfY+N/1tUfrrsoyX1RnPGzKetmY+7sp82J91f3LW3RlZt+dm31yUfX15ztU1OVcYSFK9IecSA0mqt+ZeYCBJ9a7ccwwkqd6fd4aBJNVH8k4xkKT6ZN4JBpJUn80/xkCS6kv5RxhIUn294BADSarvFBxgIEn1w4J9DCSpfla4h4Ek1a8KdzGQpPp90Q4GklR/KdoGANKd6y5LxwwKAAAAAElFTkSuQmCC',
  ),
);

const specimenChoices = [
  ChoiceOption('home', 'Home'),
  ChoiceOption('search', 'Search'),
  ChoiceOption('profile', 'Profile'),
];

const previewTabs = [
  TabBarItem(value: 'home', label: 'Home', icon: IconName.house),
  TabBarItem(value: 'search', label: 'Search', icon: IconName.search),
  TabBarItem(value: 'profile', label: 'Profile', icon: IconName.user),
];

/// Takes the spacing from the specimen's own context rather than from where the column ends up,
/// since an overlay's content is drawn in a route of its own.
Widget specimenColumn(BuildContext context, List<Widget> children) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  spacing: AcmeTheme.of(context).space.s3,
  children: children,
);

Widget specimenWrap(BuildContext context, List<Widget> children) => Wrap(
  spacing: AcmeTheme.of(context).space.s2,
  runSpacing: AcmeTheme.of(context).space.s2,
  crossAxisAlignment: WrapCrossAlignment.center,
  children: children,
);

/// A specimen whose overlay the app opens and closes, which the preview can draw already open.
abstract class OverlaySpecimen extends StatefulWidget {
  const OverlaySpecimen({super.key, this.initiallyOpen = false});
  final bool initiallyOpen;
}

abstract class OverlaySpecimenState<T extends OverlaySpecimen>
    extends State<T> {
  late bool open = widget.initiallyOpen;

  void show() => setState(() => open = true);
  void close() => setState(() => open = false);
}
