import 'package:flutter/widgets.dart';

import 'theme.dart';
import 'tokens/types.dart';

// What a DateTimePicker says to the DatePicker and the TimePicker it is made of. Exported, and in a
// file of its own, so that a copy of one of them (`xds eject`) and the library's others still hear
// each other: an inherited widget is found by its type, and a copy's is another type.

/// Shows the times of the pickers under it on a 24-hour clock where [on], whatever clock the
/// locale has: how a DateTimePicker hands `use24Hour` to the TimePicker it is made of.
class Clock24 extends InheritedWidget {
  const Clock24({super.key, required this.on, required super.child});

  final bool on;

  @override
  bool updateShouldNotify(Clock24 oldWidget) => on != oldWidget.on;
}

/// Has the control of the fields under it take the place of their icon on touch, where it is as
/// large as a field is high: how a DateTimePicker keeps room for the day in a field that shares its
/// row with another.
class ClearOverIcon extends InheritedWidget {
  const ClearOverIcon({super.key, required super.child});

  static bool of(BuildContext context) =>
      AcmeTheme.of(context).input == Input.touch &&
      context.dependOnInheritedWidgetOfExactType<ClearOverIcon>() != null;

  @override
  bool updateShouldNotify(ClearOverIcon oldWidget) => false;
}
