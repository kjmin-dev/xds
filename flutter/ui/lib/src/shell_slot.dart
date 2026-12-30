import 'package:flutter/widgets.dart';

/// The part of an AppShell that its Sidebar is drawn in: what the shell says to the sidebar, and
/// hears from it.
///
/// It is exported, and in a file of its own: `xds eject` copies the file of a component and the
/// ones the library does not export, and an AppShell and a Sidebar of which one is a copy have to
/// use the same slot.
class ShellSlot extends InheritedWidget {
  const ShellSlot({
    super.key,
    this.drawer = false,
    this.narrow = false,
    this.onCollapsed,
    required super.child,
  });

  /// Whether it is the drawer, which has a surface and a padding of its own.
  final bool drawer;

  /// Whether the slot is as wide as a rail, and not as an open sidebar.
  final bool narrow;

  /// Called while the tree is built, with a sidebar in the slot and whether it is collapsed.
  final void Function(Object sidebar, bool collapsed)? onCollapsed;

  /// The slot of the closest shell, or null outside one.
  static ShellSlot? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ShellSlot>();

  @override
  bool updateShouldNotify(ShellSlot oldWidget) =>
      oldWidget.drawer != drawer || oldWidget.narrow != narrow;
}
