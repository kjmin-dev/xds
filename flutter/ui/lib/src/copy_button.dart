import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'button.dart';
import 'defaults.dart';
import 'labels.dart';
import 'tokens/tokens.g.dart';

enum CopyButtonVariant { secondary, ghost }

enum CopyButtonSize { sm, md }

/// A button that copies [value] to the clipboard and briefly confirms the copy.
class CopyButton extends StatefulWidget {
  const CopyButton({
    super.key,
    required this.value,
    this.label,
    this.copiedLabel,
    this.variant,
    this.size,
    this.disabled = false,
    this.copiedDuration = 2000,
    this.onCopy,
  });

  final String value;
  final String? label;
  final String? copiedLabel;
  final CopyButtonVariant? variant;
  final CopyButtonSize? size;
  final bool disabled;
  final int copiedDuration;
  final ValueChanged<String>? onCopy;

  @override
  State<CopyButton> createState() => _CopyButtonState();
}

class _CopyButtonState extends State<CopyButton> {
  bool _copied = false;
  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _handlePress() {
    if (widget.disabled) return;
    unawaited(Clipboard.setData(ClipboardData(text: widget.value)));
    _timer?.cancel();
    setState(() => _copied = true);
    widget.onCopy?.call(widget.value);
    _timer = Timer(Duration(milliseconds: widget.copiedDuration), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final labels = Labels.of(context);
    final defaults = Defaults.of(context).copyButton;
    final resolvedVariant =
        widget.variant ?? defaults.variant ?? CopyButtonVariant.secondary;
    final resolvedSize = widget.size ?? defaults.size ?? CopyButtonSize.md;

    return Button(
      label: _copied
          ? (widget.copiedLabel ?? labels.copied)
          : (widget.label ?? labels.copy),
      variant: resolvedVariant == CopyButtonVariant.ghost
          ? ButtonVariant.ghost
          : ButtonVariant.secondary,
      size: resolvedSize == CopyButtonSize.sm ? ControlSize.sm : ControlSize.md,
      disabled: widget.disabled,
      iconStart: _copied ? IconName.check : IconName.copy,
      onPressed: _handlePress,
    );
  }
}
