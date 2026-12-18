import 'package:flutter/widgets.dart';

import 'theme.dart';

enum ButtonGroupOrientation { horizontal, vertical }

/// Groups related buttons in a row or column with shared spacing or joined edges.
class ButtonGroup extends StatelessWidget {
  const ButtonGroup({
    super.key,
    this.label,
    this.orientation = ButtonGroupOrientation.horizontal,
    this.attached = false,
    this.child = const [],
  });

  final String? label;
  final ButtonGroupOrientation orientation;
  final bool attached;
  final List<Widget> child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final vertical = orientation == ButtonGroupOrientation.vertical;
    final content = Flex(
      direction: vertical ? Axis.vertical : Axis.horizontal,
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: vertical
          ? CrossAxisAlignment.stretch
          : CrossAxisAlignment.center,
      spacing: attached ? 0 : theme.space.s2,
      children: child,
    );
    return label == null
        ? content
        : Semantics(container: true, label: label, child: content);
  }
}
