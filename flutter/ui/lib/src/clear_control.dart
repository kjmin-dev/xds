import 'package:flutter/semantics.dart' show FocusSemanticEvent;
import 'package:flutter/widgets.dart' hide Icon;

import 'icon.dart';
import 'labels.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

/// The control in a field that takes its choice away. Not exported.
class ClearControl extends StatelessWidget {
  const ClearControl({super.key, required this.label, required this.onPressed});

  /// The field's label, which the control's name ends with.
  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return Semantics(
      container: true,
      button: true,
      label: '${Labels.of(context).clear} $label',
      child: Pressable(
        onPressed: onPressed,
        alignment: AlignmentDirectional.center,
        radius: BorderRadius.circular(theme.radius.full),
        builder: (pressed, hovered) => ExcludeSemantics(
          child: Icon(
            IconName.circleX,
            size: IconSize.sm,
            color: pressed || hovered ? c.fieldText : c.fieldPlaceholder,
          ),
        ),
      ),
    );
  }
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

/// Gives the focus, and a screen reader's place, to the field a [ClearControl] was in: the control
/// goes with the choice, and either would be lost with it.
void returnToField(FocusNode field) {
  field.requestFocus();
  field.context?.findRenderObject()?.sendSemanticsEvent(
    const FocusSemanticEvent(),
  );
}
