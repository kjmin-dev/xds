import 'package:flutter/widgets.dart' hide Text;

import 'text.dart';
import 'theme.dart';

/// Combines an input with leading or trailing text addons inside one bordered frame.
class InputGroup extends StatelessWidget {
  const InputGroup({
    super.key,
    this.startAddon,
    this.endAddon,
    this.disabled = false,
    this.invalid = false,
    this.child,
  });

  final String? startAddon;
  final String? endAddon;
  final bool disabled;
  final bool invalid;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final borderColor = invalid ? c.fieldBorderInvalid : c.fieldBorder;
    final backgroundColor = disabled ? c.backgroundDisabled : c.fieldBackground;

    return Container(
      constraints: BoxConstraints(minHeight: theme.sizes.controlMd),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(theme.radius.md),
        border: Border.all(color: borderColor, width: theme.border.widthThin),
      ),
      clipBehavior: Clip.antiAlias,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (startAddon case final text? when text.isNotEmpty)
              Container(
                padding: EdgeInsets.symmetric(horizontal: theme.space.s3),
                alignment: AlignmentDirectional.center,
                decoration: BoxDecoration(
                  color: c.controlDefault,
                  border: BorderDirectional(
                    end: BorderSide(
                      color: c.borderDefault,
                      width: theme.border.widthThin,
                    ),
                  ),
                ),
                child: Text(
                  text,
                  variant: TextVariant.detail,
                  tone: TextTone.secondary,
                ),
              ),
            Expanded(
              child: Align(
                alignment: AlignmentDirectional.centerStart,
                child: child ?? const SizedBox.shrink(),
              ),
            ),
            if (endAddon case final text? when text.isNotEmpty)
              Container(
                padding: EdgeInsets.symmetric(horizontal: theme.space.s3),
                alignment: AlignmentDirectional.center,
                decoration: BoxDecoration(
                  color: c.controlDefault,
                  border: BorderDirectional(
                    start: BorderSide(
                      color: c.borderDefault,
                      width: theme.border.widthThin,
                    ),
                  ),
                ),
                child: Text(
                  text,
                  variant: TextVariant.detail,
                  tone: TextTone.secondary,
                ),
              ),
          ],
        ),
      ),
    );
  }
}
