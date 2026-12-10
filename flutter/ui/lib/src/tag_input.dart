import 'package:flutter/widgets.dart';

import 'choices.dart';
import 'defaults.dart';
import 'labels.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

enum TagInputSize { sm, md }

/// An input that manages a list of removable tag chips.
class TagInput extends StatefulWidget {
  const TagInput({
    super.key,
    required this.label,
    this.values,
    this.defaultValues = const [],
    this.suggestions = const [],
    this.placeholder,
    this.description,
    this.error,
    this.maxTags,
    this.allowDuplicates = false,
    this.disabled = false,
    this.size,
    this.removeLabel,
    this.onValuesChanged,
  });

  final String label;
  final List<String>? values;
  final List<String> defaultValues;
  final List<String> suggestions;
  final String? placeholder;
  final String? description;
  final String? error;
  final int? maxTags;
  final bool allowDuplicates;
  final bool disabled;
  final TagInputSize? size;
  final String? removeLabel;
  final ValueChanged<List<String>>? onValuesChanged;

  @override
  State<TagInput> createState() => _TagInputState();
}

class _TagInputState extends State<TagInput> {
  late List<String> _uncontrolled = List<String>.of(widget.defaultValues);
  final TextEditingController _controller = TextEditingController();
  final FocusNode _focusNode = FocusNode();

  List<String> get _current => widget.values ?? _uncontrolled;

  bool get _atLimit =>
      widget.maxTags != null && _current.length >= widget.maxTags!;

  @override
  void dispose() {
    _controller.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _commit(String raw) {
    final nextTag = raw.trim();
    if (nextTag.isEmpty || _atLimit || widget.disabled) return;
    if (!widget.allowDuplicates &&
        _current.any((t) => t.toLowerCase() == nextTag.toLowerCase())) {
      return;
    }
    final next = [..._current, nextTag];
    if (widget.values == null) {
      setState(() => _uncontrolled = next);
    }
    widget.onValuesChanged?.call(next);
    _controller.clear();
  }

  void _removeAt(int index) {
    if (widget.disabled) return;
    final next = [
      for (var i = 0; i < _current.length; i++)
        if (i != index) _current[i],
    ];
    if (widget.values == null) {
      setState(() => _uncontrolled = next);
    }
    widget.onValuesChanged?.call(next);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final resolvedSize =
        widget.size ?? Defaults.of(context).tagInput.size ?? TagInputSize.md;
    final borderColor = widget.error != null
        ? c.fieldBorderInvalid
        : c.fieldBorder;
    final paddingV = resolvedSize == TagInputSize.sm
        ? theme.space.s1
        : theme.space.s2;
    final removeTemplate = widget.removeLabel ?? labels.removeItem;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: theme.space.s1,
      children: [
        Text(
          widget.label,
          style: theme.text(theme.typography.label, c.textPrimary),
        ),
        Opacity(
          opacity: widget.disabled ? 0.5 : 1,
          child: Container(
            padding: EdgeInsets.symmetric(
              horizontal: theme.space.s2,
              vertical: paddingV,
            ),
            decoration: BoxDecoration(
              color: c.fieldBackground,
              borderRadius: BorderRadius.circular(theme.radius.md),
              border: Border.all(
                color: borderColor,
                width: theme.border.widthThin,
              ),
            ),
            child: Wrap(
              spacing: theme.space.s1,
              runSpacing: theme.space.s1,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                for (final (index, tag) in _current.indexed)
                  Semantics(
                    hint: removeTemplate.replaceAll('{name}', tag),
                    child: Chip(
                      label: tag,
                      iconStart: IconName.x,
                      disabled: widget.disabled,
                      onPressed: () => _removeAt(index),
                    ),
                  ),
                IntrinsicWidth(
                  stepWidth: 80,
                  child: Stack(
                    alignment: AlignmentDirectional.centerStart,
                    children: [
                      if (_controller.text.isEmpty &&
                          _current.isEmpty &&
                          widget.placeholder != null)
                        IgnorePointer(
                          child: Text(
                            widget.placeholder!,
                            style: theme.text(
                              theme.typography.body,
                              c.fieldPlaceholder,
                            ),
                          ),
                        ),
                      EditableText(
                        controller: _controller,
                        focusNode: _focusNode,
                        readOnly: widget.disabled || _atLimit,
                        style: theme.text(theme.typography.body, c.fieldText),
                        cursorColor: c.borderFocus,
                        backgroundCursorColor: c.backgroundBase,
                        onChanged: (text) {
                          if (text.endsWith(',') || text.endsWith('\n')) {
                            _commit(text.substring(0, text.length - 1));
                          } else {
                            setState(() {});
                          }
                        },
                        onSubmitted: _commit,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (widget.description != null && widget.error == null)
          Text(
            widget.description!,
            style: theme.text(theme.typography.detail, c.textSecondary),
          ),
        if (widget.error != null)
          Text(
            widget.error!,
            style: theme.text(theme.typography.detail, c.statusDanger),
          ),
      ],
    );
  }
}
