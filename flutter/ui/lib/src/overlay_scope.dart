import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart';

// Exported for the copies of `xds eject`: an inherited widget is found by its type, and the overlays
// and fields of a copy have to find those the library's put around them, and the other way round.

/// The tap groups of the overlays a widget is inside that close on a press outside them: a
/// Popover's surface, the list of a Menu, a Select or a Combobox.
///
/// An overlay is drawn above the page, outside the overlay it opened from, so a press in it would
/// count as one outside that overlay and close it, and what it opened with it. What an overlay
/// draws is therefore an [OverlayRegion] of these groups. A sheet or a dialog needs none: under
/// the route on top, a region hears of no press outside it.
class PressGroups extends InheritedWidget {
  const PressGroups({super.key, required this.groups, required super.child});
  final List<Object> groups;

  static List<Object> of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<PressGroups>()?.groups ??
      const [];

  @override
  bool updateShouldNotify(PressGroups old) => !listEquals(old.groups, groups);
}

/// What an overlay draws above the page: a part of the overlays it opened from ([outer], the
/// [PressGroups] of that place), so that a press in it is not one outside them, and of its own
/// [group] if it closes on a press outside itself, which calls [onPressOutside]. The press is not
/// taken from what is under it.
class OverlayRegion extends StatelessWidget {
  const OverlayRegion({
    super.key,
    required this.outer,
    this.group,
    this.onPressOutside,
    required this.child,
  });
  final List<Object> outer;
  final Object? group;
  final VoidCallback? onPressOutside;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final own = group;
    if (own == null && outer.isEmpty) return child;
    Widget region = PressGroups(
      groups: [...outer, if (own != null && !outer.contains(own)) own],
      child: child,
    );
    if (own != null) {
      final outside = onPressOutside;
      region = TapRegion(
        groupId: own,
        onTapOutside: outside == null ? null : (_) => outside(),
        child: region,
      );
    }
    // A region is in one group, so there is one around it for each overlay it is inside.
    for (final group in outer) {
      if (group != own) region = TapRegion(groupId: group, child: region);
    }
    return region;
  }
}

/// How many frames what a widget is given is behind what the owner of the panel it is in last
/// built: one for each sheet or dialog around it, and none on the page.
///
/// A panel is a route above the page, which cannot be built again while its owner is being
/// built, so it shows what its owner built in the frame after. A field that compared what it is
/// given with what was typed before then would take the text from before the edit for the
/// owner's answer to it.
class ContentLag extends InheritedWidget {
  const ContentLag({super.key, required this.frames, required super.child});
  final int frames;

  static int of(BuildContext context) =>
      context.getInheritedWidgetOfExactType<ContentLag>()?.frames ?? 0;

  @override
  bool updateShouldNotify(ContentLag old) => old.frames != frames;
}
