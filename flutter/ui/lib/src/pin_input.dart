import 'package:flutter/widgets.dart' as w;
import 'package:flutter/services.dart';

import 'fields.dart';

enum PinInputType { numeric, alphanumeric }

class PinInput extends w.StatelessWidget {
  const PinInput({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.onComplete,
    this.length = 6,
    this.type = PinInputType.numeric,
    this.mask = false,
    this.otp = true,
    this.description,
    this.error,
    this.disabled = false,
  }) : assert(length >= 1 && length <= 32);
  final String label, value;
  final w.ValueChanged<String> onChanged;
  final w.ValueChanged<String>? onComplete;
  final int length;
  final PinInputType type;
  final bool mask, otp, disabled;
  final String? description, error;

  @override
  w.Widget build(w.BuildContext context) => FieldFrame(
    label: label,
    description: description,
    error: error,
    child: w.AutofillGroup(
      child: FieldInput(
        label: label,
        value: value,
        rows: 1,
        disabled: disabled,
        description: description,
        error: error,
        keyboardType: type == PinInputType.numeric
            ? TextInputType.number
            : TextInputType.text,
        autofillHints: otp ? const [w.AutofillHints.oneTimeCode] : null,
        obscureText: mask,
        autocorrect: false,
        onChanged: (text) {
          final cleaned = text.replaceAll(
            type == PinInputType.numeric
                ? RegExp('[^0-9]')
                : RegExp('[^a-zA-Z0-9]'),
            '',
          );
          final next = cleaned.substring(0, cleaned.length.clamp(0, length));
          if (next == value) return;
          onChanged(next);
          if (next.length == length) onComplete?.call(next);
        },
      ),
    ),
  );
}
