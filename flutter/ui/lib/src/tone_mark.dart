import 'package:flutter/widgets.dart';

import 'badges.dart' show BannerTone;
import 'theme.dart';

/// What a `Banner` and a `Toast` put before their message for its tone. A screen reader does not
/// find it: the message says what happened. Public for a copy of either that `xds eject` makes.
class ToneMark extends StatelessWidget {
  const ToneMark({
    super.key,
    required this.tone,
    required this.color,
    required this.on,
  });

  final BannerTone tone;
  final Color color;

  /// The color of the surface the mark is on, which its sign lets through.
  final Color on;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return ExcludeSemantics(
      child: Container(
        width: theme.sizes.iconMd,
        height: theme.sizes.iconMd,
        alignment: Alignment.center,
        decoration: BoxDecoration(shape: BoxShape.circle, color: color),
        child: Text(
          // Each tone has its own mark, so the tone does not depend on color.
          switch (tone) {
            BannerTone.info => 'i',
            BannerTone.success => '✓',
            BannerTone.warning => '!',
            BannerTone.danger => '×',
          },
          maxLines: 1,
          textScaler: TextScaler.noScaling,
          style: theme.text(theme.typography.footnote, on),
        ),
      ),
    );
  }
}
