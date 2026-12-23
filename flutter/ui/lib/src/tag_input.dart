import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'choices.dart';
import 'defaults.dart';
import 'labels.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

enum TagInputSize { sm, md }

/// The [suggestions] that match what is typed, without the tags there are already unless
/// [allowDuplicates]. The same as the web libraries' `filterTagSuggestions`.
@visibleForTesting
List<String> matchingSuggestions(
  List<String> suggestions,
  String typed,
  List<String> tags, {
  bool allowDuplicates = false,
}) {
  final query = typed.trim().toLowerCase();
  final taken = {
    if (!allowDuplicates)
      for (final tag in tags) tag.toLowerCase(),
  };
  return [
    for (final item in suggestions)
      if (!taken.contains(item.toLowerCase()) &&
          item.toLowerCase().contains(query))
        item,
  ];
}

/// An input that manages a list of removable tag chips. Enter or a comma makes what is typed a
/// tag, and Backspace in an empty field removes the last one.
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

  /// Listed under the field while it has the focus, those that match what is typed. A press on
  /// one adds it, and so does Enter on the one the arrow keys reached.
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
  late final FocusNode _focusNode = FocusNode()..addListener(_focusChanged);
  final ScrollController _scroll = ScrollController();

  /// The suggestion the arrow keys reached, or -1.
  int _highlighted = -1;

  /// Whether Escape closed the suggestions, until something is typed again.
  bool _closed = false;

  void _focusChanged() => setState(() {
    _highlighted = -1;
    _closed = false;
  });

  List<String> get _suggested =>
      !_focusNode.hasFocus || _closed || widget.disabled || _atLimit
      ? const []
      : matchingSuggestions(
          widget.suggestions,
          _controller.text,
          _current,
          allowDuplicates: widget.allowDuplicates,
        );

  List<String> get _current => widget.values ?? _uncontrolled;

  bool get _atLimit =>
      widget.maxTags != null && _current.length >= widget.maxTags!;

  @override
  void dispose() {
    _controller.dispose();
    _focusNode.dispose();
    _scroll.dispose();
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
    setState(() {
      _highlighted = -1;
      _closed = false;
    });
  }

  KeyEventResult _key(FocusNode _, KeyEvent event) {
    // The keys are the input method's own while it composes.
    if (event is KeyUpEvent || _controller.value.isComposingRangeValid) {
      return KeyEventResult.ignored;
    }
    final suggested = _suggested;
    switch (event.logicalKey) {
      case LogicalKeyboardKey.backspace
          when _controller.text.isEmpty && _current.isNotEmpty:
        _removeAt(_current.length - 1);
      case LogicalKeyboardKey.arrowDown when suggested.isNotEmpty:
        _highlight(_highlighted + 1, suggested.length);
      case LogicalKeyboardKey.arrowUp when suggested.isNotEmpty:
        _highlight(
          _highlighted < 0 ? suggested.length - 1 : _highlighted - 1,
          suggested.length,
        );
      case LogicalKeyboardKey.enter || LogicalKeyboardKey.numpadEnter
          when _highlighted >= 0 && _highlighted < suggested.length:
        _commit(suggested[_highlighted]);
      case LogicalKeyboardKey.escape when suggested.isNotEmpty:
        setState(() {
          _closed = true;
          _highlighted = -1;
        });
      default:
        return KeyEventResult.ignored;
    }
    return KeyEventResult.handled;
  }

  void _highlight(int index, int count) {
    setState(() => _highlighted = index.clamp(0, count - 1));
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_scroll.hasClients || _highlighted < 0) return;
      final position = _scroll.position;
      // The rows are all as tall as each other.
      final row =
          (position.maxScrollExtent + position.viewportDimension) / count;
      final top = row * _highlighted;
      final bottom = top + row - position.viewportDimension;
      if (position.pixels > top) position.jumpTo(top);
      if (position.pixels < bottom) position.jumpTo(bottom);
    });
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
        : _focusNode.hasFocus
        ? c.fieldBorderFocus
        : c.fieldBorder;
    final suggested = _suggested;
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
                          child: ExcludeSemantics(
                            child: Text(
                              widget.placeholder!,
                              style: theme.text(
                                theme.typography.body,
                                c.fieldPlaceholder,
                              ),
                            ),
                          ),
                        ),
                      Semantics(
                        label: widget.label,
                        hint: widget.error ?? widget.description,
                        enabled: !widget.disabled && !_atLimit,
                        child: Focus(
                          canRequestFocus: false,
                          skipTraversal: true,
                          onKeyEvent: _key,
                          child: EditableText(
                            controller: _controller,
                            focusNode: _focusNode,
                            readOnly: widget.disabled || _atLimit,
                            style: theme.text(
                              theme.typography.body,
                              c.fieldText,
                            ),
                            cursorColor: c.borderFocus,
                            backgroundCursorColor: c.backgroundBase,
                            onChanged: (text) {
                              if (text.endsWith(',') || text.endsWith('\n')) {
                                final typed = text.substring(
                                  0,
                                  text.length - 1,
                                );
                                // A tag that is refused stays to be changed, without the comma.
                                _controller.value = TextEditingValue(
                                  text: typed,
                                  selection: TextSelection.collapsed(
                                    offset: typed.length,
                                  ),
                                );
                                _commit(typed);
                              }
                              setState(() {
                                _highlighted = -1;
                                _closed = false;
                              });
                            },
                            // The field keeps the focus for the next tag.
                            onEditingComplete: () {
                              if (_controller.text.trim().isEmpty) {
                                _focusNode.unfocus();
                              }
                            },
                            onSubmitted: _commit,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (suggested.isNotEmpty)
          // A press here is one in the field, which keeps the focus.
          TextFieldTapRegion(
            child: Semantics(
              container: true,
              explicitChildNodes: true,
              label: widget.label,
              child: Container(
                constraints: BoxConstraints(maxHeight: theme.space.s16 * 3),
                decoration: BoxDecoration(
                  color: c.menuBackground,
                  borderRadius: BorderRadius.circular(theme.radius.md),
                  border: Border.all(
                    color: c.menuBorder,
                    width: theme.border.widthThin,
                  ),
                  boxShadow: [theme.shadow.overlay.toBoxShadow()],
                ),
                child: ListView.builder(
                  controller: _scroll,
                  shrinkWrap: true,
                  padding: EdgeInsets.all(theme.space.s1),
                  itemCount: suggested.length,
                  itemBuilder: (_, index) => _Suggestion(
                    label: suggested[index],
                    highlighted: index == _highlighted,
                    onPressed: () => _commit(suggested[index]),
                  ),
                ),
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

class _Suggestion extends StatelessWidget {
  const _Suggestion({
    required this.label,
    required this.highlighted,
    required this.onPressed,
  });

  final String label;
  final bool highlighted;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return Semantics(
      button: true,
      selected: highlighted,
      // The arrow keys of the field reach it, and Tab goes on from the field.
      child: ExcludeFocus(
        child: Pressable(
          onPressed: onPressed,
          builder: (pressed, hovered) => Container(
            constraints: BoxConstraints(minHeight: theme.sizes.targetMin),
            alignment: AlignmentDirectional.centerStart,
            padding: EdgeInsets.symmetric(
              horizontal: theme.space.s2,
              vertical: theme.space.s1,
            ),
            decoration: BoxDecoration(
              color: pressed
                  ? c.menuItemBackgroundPressed
                  : hovered || highlighted
                  ? c.menuItemBackgroundHover
                  : null,
              borderRadius: BorderRadius.circular(theme.radius.sm),
            ),
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.text(theme.typography.body, c.menuText),
            ),
          ),
        ),
      ),
    );
  }
}
