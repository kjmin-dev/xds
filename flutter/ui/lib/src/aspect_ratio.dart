import 'package:flutter/widgets.dart' as w;

import 'defaults.dart';
import 'theme.dart';

/// Semantic aspect ratio presets for [AspectRatio].
enum AspectRatioValue {
  ratio1x1(1.0),
  ratio4x3(4 / 3),
  ratio16x9(16 / 9),
  ratio21x9(21 / 9),
  ratio3x4(3 / 4);

  const AspectRatioValue(this.value);
  final double value;
}

/// Constrains child media or layout content to a semantic aspect ratio.
class AspectRatio extends w.StatelessWidget {
  const AspectRatio({super.key, this.ratio, required this.child});

  final AspectRatioValue? ratio;
  final w.Widget child;

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    final resolved =
        ratio ??
        Defaults.of(context).aspectRatio.ratio ??
        AspectRatioValue.ratio16x9;
    return w.ClipRRect(
      borderRadius: w.BorderRadius.circular(theme.radius.md),
      child: w.AspectRatio(aspectRatio: resolved.value, child: child),
    );
  }
}
