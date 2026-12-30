import 'package:flutter/widgets.dart';

/// Tells a Message whether it came into a Conversation the reader already has in front of them,
/// so that a screen reader is told of it, and not of the feed that was there. Exported so that a copy
/// of either (`xds eject`) and the library's other still hear each other.
///
/// The feed itself cannot say it: a live region is read out whole, and the messages a long feed
/// builds as the reader scrolls back are not new.
class Arrival extends InheritedWidget {
  const Arrival({super.key, required this.isNew, required super.child});
  final bool Function() isNew;

  static bool of(BuildContext context) =>
      context.getInheritedWidgetOfExactType<Arrival>()?.isNew() ?? false;

  @override
  bool updateShouldNotify(Arrival old) => false;
}
