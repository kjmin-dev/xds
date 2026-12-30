import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;

import 'button.dart';
import 'icon.dart';
import 'labels.dart';
import 'overlay_scope.dart';
import 'text.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

class FieldFrame extends w.StatelessWidget {
  const FieldFrame({
    super.key,
    required this.label,
    required this.child,
    this.description,
    this.error,
    this.counter,
  });
  final String label;
  final String? description, error, counter;
  final w.Widget child;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context);
    return w.Column(
      mainAxisSize: w.MainAxisSize.min,
      crossAxisAlignment: w.CrossAxisAlignment.stretch,
      spacing: theme.space.s1,
      children: [
        Text(label, variant: TextVariant.label, tone: TextTone.inherit),
        child,
        if (error != null || description != null || counter != null)
          w.Row(
            crossAxisAlignment: w.CrossAxisAlignment.start,
            spacing: theme.space.s2,
            children: [
              w.Expanded(
                child: error != null
                    ? w.Semantics(
                        liveRegion: true,
                        child: Text(
                          error!,
                          variant: TextVariant.footnote,
                          tone: TextTone.danger,
                        ),
                      )
                    : description != null
                    ? Text(
                        description!,
                        variant: TextVariant.footnote,
                        tone: TextTone.secondary,
                      )
                    : const w.SizedBox.shrink(),
              ),
              if (counter != null)
                Text(
                  counter!,
                  variant: TextVariant.footnote,
                  tone: TextTone.secondary,
                ),
            ],
          ),
      ],
    );
  }
}

class FieldBox extends w.StatelessWidget {
  const FieldBox({
    super.key,
    required this.child,
    this.focused = false,
    this.invalid = false,
    this.disabled = false,
    this.pill = false,
  });
  final w.Widget child;
  final bool focused, invalid, disabled, pill;
  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    return w.Container(
      constraints: w.BoxConstraints(minHeight: theme.sizes.controlMd),
      padding: w.EdgeInsets.symmetric(
        horizontal: theme.space.s3,
        vertical: theme.space.s1,
      ),
      alignment: w.AlignmentDirectional.centerStart,
      decoration: w.BoxDecoration(
        color: disabled ? c.backgroundDisabled : c.fieldBackground,
        borderRadius: w.BorderRadius.circular(
          pill ? theme.radius.full : theme.radius.md,
        ),
      ),
      foregroundDecoration: w.BoxDecoration(
        borderRadius: w.BorderRadius.circular(
          pill ? theme.radius.full : theme.radius.md,
        ),
        border: w.Border.all(
          color: invalid
              ? c.fieldBorderInvalid
              : focused
              ? c.fieldBorderFocus
              : disabled
              ? c.borderDefault
              : c.fieldBorder,
          width: focused || invalid
              ? theme.border.widthThick
              : theme.border.widthThin,
        ),
      ),
      child: w.DefaultTextStyle.merge(
        style: w.TextStyle(color: c.fieldPlaceholder),
        child: child,
      ),
    );
  }
}

class TextField extends w.StatelessWidget {
  const TextField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.description,
    this.error,
    this.placeholder,
    this.leading,
    this.trailing,
    this.multiline = false,
    this.rows = 3,
    this.maxLength,
    this.disabled = false,
    this.readOnly = false,
    this.secure = false,
    this.onSubmit,
  }) : assert(rows > 0),
       assert(maxLength == null || maxLength > 0);
  final String label, value;
  final w.ValueChanged<String> onChanged;
  final w.ValueChanged<String>? onSubmit;
  final String? description, error, placeholder;
  final w.Widget? leading, trailing;
  final bool multiline, disabled, secure;

  /// The text can be selected and copied, and not changed. The field takes the focus, and no
  /// on-screen keyboard comes up for it.
  final bool readOnly;
  final int rows;
  final int? maxLength;
  @override
  w.Widget build(w.BuildContext context) => FieldFrame(
    label: label,
    description: description,
    error: error,
    counter: maxLength == null ? null : '${value.characters.length}/$maxLength',
    child: FieldInput(
      label: label,
      value: value,
      onChanged: onChanged,
      onSubmit: onSubmit,
      placeholder: placeholder,
      leading: leading,
      trailing: trailing,
      rows: multiline ? rows : 1,
      maxLength: maxLength,
      disabled: disabled,
      readOnly: readOnly,
      obscureText: secure && !multiline,
      autocorrect: !(secure && !multiline),
      error: error,
      description: description,
    ),
  );
}

class SearchField extends w.StatelessWidget {
  const SearchField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.placeholder,
    this.onSubmit,
    this.clearLabel,
    this.disabled = false,
    this.readOnly = false,
  });
  final String value, label;

  /// Names the control that empties the field: the `clear` of the closest [Labels] unless set.
  final String? clearLabel;
  final String? placeholder;
  final w.ValueChanged<String> onChanged;
  final w.ValueChanged<String>? onSubmit;
  final bool disabled;

  /// The query can be selected and copied, and neither changed nor emptied. The field takes the
  /// focus, and no on-screen keyboard comes up for it.
  final bool readOnly;
  @override
  w.Widget build(w.BuildContext context) => FieldInput(
    label: label,
    value: value,
    onChanged: onChanged,
    onSubmit: onSubmit,
    placeholder: placeholder,
    disabled: disabled,
    readOnly: readOnly,
    search: true,
    rows: 1,
    leading: const Icon(IconName.search, size: IconSize.sm),
    trailing: value.isEmpty || disabled || readOnly
        ? null
        : IconButton(
            icon: IconName.x,
            label: clearLabel ?? Labels.of(context).clear,
            variant: ButtonVariant.ghost,
            size: ControlSize.sm,
            onPressed: () => onChanged(''),
          ),
  );
}

/// The input of a [TextField] and a [SearchField], and of a Combobox, which draws its own field
/// around it. Not exported.
///
/// A component whose field has colors of its own, as a ColorPicker's has, gives its [box], [style]
/// and [cursorColor]: the input, its handles and its edit menu stay the library's.
class FieldInput extends w.StatefulWidget {
  const FieldInput({
    super.key,
    required this.value,
    required this.label,
    required this.onChanged,
    required this.rows,
    required this.disabled,
    this.readOnly = false,
    this.search = false,
    this.onSubmit,
    this.error,
    this.description,
    this.placeholder,
    this.leading,
    this.trailing,
    this.maxLength,
    this.autofocus = false,
    this.onFocusChanged,
    this.keyboardType,
    this.autofillHints,
    this.obscureText = false,
    this.autocorrect = true,
    this.style,
    this.cursorColor,
    this.box,
    this.maxRows,
    this.onEdited,
    this.onEnter,
    this.onEscape,
    this.keepsFocus = false,
    this.focusNode,
  });
  final String value, label;
  final w.ValueChanged<String> onChanged;
  final w.ValueChanged<String>? onSubmit;

  /// Called with whether the input has the focus, each time that changes.
  final w.ValueChanged<bool>? onFocusChanged;
  final String? placeholder, error, description;
  final bool search, disabled, readOnly, autofocus;
  final TextInputType? keyboardType;
  final Iterable<String>? autofillHints;
  final bool obscureText, autocorrect;
  final w.Widget? leading, trailing;
  final int rows;
  final int? maxLength;

  /// The text's style and the cursor's color, in place of a field's.
  final w.TextStyle? style;
  final w.Color? cursorColor;

  /// Draws the box around the input, in place of a [FieldBox].
  final w.Widget Function(w.Widget input)? box;

  /// How many lines the input grows to with its text before it scrolls. Without one, it keeps
  /// [rows].
  final int? maxRows;

  /// Called after [onChanged] with where the caret is too.
  final w.ValueChanged<TextEditingValue>? onEdited;

  /// Called with the text for Enter without Shift, which then starts no line. Not while an input
  /// method is composing: that Enter is its own.
  final w.ValueChanged<String>? onEnter;

  /// Called for Escape. Not while an input method is composing, which drops what it composes
  /// with it: that one goes to nothing around the field either.
  final w.VoidCallback? onEscape;

  /// Whether the input keeps the focus after [onSubmit], which a field of one line otherwise
  /// gives up with it.
  final bool keepsFocus;

  /// The input's focus, for an owner that gives it back to the input. Its own otherwise.
  final w.FocusNode? focusNode;
  @override
  w.State<FieldInput> createState() => _InputState();
}

class _InputState extends w.State<FieldInput>
    implements w.TextSelectionGestureDetectorBuilderDelegate {
  late final controller = w.TextEditingController(text: widget.value);
  late final focus = (widget.focusNode ?? w.FocusNode())
    ..canRequestFocus = !widget.disabled
    ..addListener(_focusChanged);
  @override
  final editableTextKey = w.GlobalKey<w.EditableTextState>();
  late final gestures = w.TextSelectionGestureDetectorBuilder(delegate: this);
  @override
  bool get forcePressEnabled => false;
  @override
  bool get selectionEnabled => !widget.disabled;
  void _focusChanged() {
    setState(() {});
    widget.onFocusChanged?.call(focus.hasFocus);
  }

  void _reconcile() {
    if (controller.text == widget.value) return;
    final current = controller.value;
    final selection = current.selection;
    final composing = current.composing;
    final keepComposing =
        composing.isValid &&
        composing.isNormalized &&
        composing.end <= widget.value.length;
    // Preserve the IME composing range while it still fits in the accepted text, and keep both
    // selection ends inside the text when the caller transforms or rejects an edit.
    controller.value = w.TextEditingValue(
      text: widget.value,
      selection: selection.isValid
          ? w.TextSelection(
              baseOffset: selection.baseOffset.clamp(0, widget.value.length),
              extentOffset: selection.extentOffset.clamp(
                0,
                widget.value.length,
              ),
              affinity: selection.affinity,
            )
          : w.TextSelection.collapsed(offset: widget.value.length),
      composing: keepComposing ? composing : w.TextRange.empty,
    );
  }

  /// The frames still to pass before what the owner gives is sure to be its answer to the last
  /// edit, and whether the end of them is being waited for.
  int _behind = 0;
  bool _settling = false;

  w.KeyEventResult _key(w.FocusNode _, w.KeyEvent event) {
    if (event.logicalKey == LogicalKeyboardKey.escape &&
        widget.onEscape != null) {
      if (controller.value.isComposingRangeValid) {
        return w.KeyEventResult.skipRemainingHandlers;
      }
      if (event is KeyDownEvent) widget.onEscape!();
      return w.KeyEventResult.handled;
    }
    final enter =
        event.logicalKey == LogicalKeyboardKey.enter ||
        event.logicalKey == LogicalKeyboardKey.numpadEnter;
    final keys = HardwareKeyboard.instance;
    if (widget.onEnter == null ||
        !enter ||
        event is KeyUpEvent ||
        keys.isShiftPressed ||
        keys.isControlPressed ||
        keys.isAltPressed ||
        keys.isMetaPressed ||
        controller.value.isComposingRangeValid) {
      return w.KeyEventResult.ignored;
    }
    // Held down, it sends once.
    if (event is KeyDownEvent) {
      widget.onEnter!(controller.text);
    }
    return w.KeyEventResult.handled;
  }

  void _edited(String text) {
    widget.onChanged(text);
    widget.onEdited?.call(controller.value);
    // In a sheet or a dialog, what the owner makes of the edit comes a frame later for each of
    // them. Until then the field is given the text from before the edit, and putting that back
    // would move the caret and end what the keyboard is composing.
    _behind = ContentLag.of(context);
    if (!_settling) {
      _settling = true;
      _settle();
    }
  }

  // An owner can keep the old value without rebuilding the parent, so the field cannot wait to
  // be given it.
  void _settle() {
    w.WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (_behind > 0) {
        _behind--;
        _settle();
        w.WidgetsBinding.instance.scheduleFrame();
        return;
      }
      _settling = false;
      _reconcile();
    });
  }

  @override
  void didUpdateWidget(FieldInput old) {
    super.didUpdateWidget(old);
    focus.canRequestFocus = !widget.disabled;
    if (_behind == 0) _reconcile();
  }

  _SelectionHandles? _ownHandles;

  // A field in an overlay has handles of its own, which are a part of that overlay; every other
  // field has those of the theme's spacing.
  _SelectionHandles _controls(SpaceTokens space, List<Object> groups) {
    if (groups.isEmpty) return _handlesFor(space);
    final own = _ownHandles;
    if (own != null &&
        identical(own.space, space) &&
        listEquals(own.groups, groups)) {
      return own;
    }
    return _ownHandles = _SelectionHandles(space, groups);
  }

  @override
  void dispose() {
    focus.removeListener(_focusChanged);
    if (focus != widget.focusNode) focus.dispose();
    controller.dispose();
    super.dispose();
  }

  @override
  w.Widget build(w.BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    // The edit menu and the handles are drawn above the page: a press on Paste or on a handle
    // is not one outside the popover the field is in.
    final groups = PressGroups.of(context);
    final role =
        widget.style ??
        theme.text(
          theme.typography.body,
          widget.disabled ? c.textDisabled : c.fieldText,
        );
    final field = w.Semantics(
      label: widget.label,
      hint: widget.error ?? widget.description,
      enabled: !widget.disabled,
      child: w.Stack(
        alignment: widget.rows > 1
            ? w.AlignmentDirectional.topStart
            : w.AlignmentDirectional.centerStart,
        children: [
          if (widget.value.isEmpty && widget.placeholder != null)
            w.ExcludeSemantics(
              child: w.Text(
                widget.placeholder!,
                style: role.copyWith(color: c.fieldPlaceholder),
              ),
            ),
          w.EditableText(
            key: editableTextKey,
            controller: controller,
            focusNode: focus,
            autofocus: widget.autofocus,
            style: role,
            cursorColor: widget.cursorColor ?? c.fieldBorderFocus,
            backgroundCursorColor: c.fieldBorder,
            selectionColor: c.accentSubtle,
            readOnly: widget.disabled || widget.readOnly,
            rendererIgnoresPointer: true,
            showSelectionHandles: true,
            selectionControls: _controls(theme.space, groups),
            contextMenuBuilder: (ctx, state) => OverlayRegion(
              outer: groups,
              child: _editMenu(ctx, state, theme),
            ),
            minLines: widget.rows,
            maxLines: widget.maxRows ?? widget.rows,
            keyboardType:
                widget.keyboardType ??
                (widget.rows > 1
                    ? TextInputType.multiline
                    : TextInputType.text),
            autofillHints: widget.autofillHints,
            obscureText: widget.obscureText,
            autocorrect: widget.autocorrect,
            enableSuggestions: widget.autocorrect && !widget.obscureText,
            textInputAction: widget.search
                ? TextInputAction.search
                : widget.rows > 1
                ? TextInputAction.newline
                : TextInputAction.done,
            inputFormatters: [
              if (widget.maxLength case final max?)
                LengthLimitingTextInputFormatter(max),
            ],
            onChanged: _edited,
            onEditingComplete: widget.keepsFocus
                ? controller.clearComposing
                : null,
            onSubmitted: widget.onSubmit,
          ),
        ],
      ),
    );
    final input = w.Row(
      spacing: theme.space.s2,
      children: [
        ?widget.leading,
        w.Expanded(
          child: widget.disabled
              ? w.IgnorePointer(child: field)
              : gestures.buildGestureDetector(
                  behavior: w.HitTestBehavior.opaque,
                  child: field,
                ),
        ),
        ?widget.trailing,
      ],
    );
    final boxed =
        widget.box?.call(input) ??
        FieldBox(
          invalid: widget.error != null,
          disabled: widget.disabled,
          focused: focus.hasFocus,
          pill: widget.search,
          child: input,
        );
    if (widget.onEnter == null && widget.onEscape == null) return boxed;
    return w.Focus(
      canRequestFocus: false,
      skipTraversal: true,
      onKeyEvent: _key,
      child: boxed,
    );
  }
}

// One set of handles per theme's spacing, so a field keeps the same controls from one build to
// the next.
final _handles = Expando<_SelectionHandles>();

_SelectionHandles _handlesFor(SpaceTokens space) =>
    _handles[space] ??= _SelectionHandles(space);

class _SelectionHandles extends w.TextSelectionControls
    with w.TextSelectionHandleControls {
  _SelectionHandles(this.space, [this.groups = const []]);

  final SpaceTokens space;

  /// The [PressGroups] of the field the handles are those of.
  final List<Object> groups;

  @override
  w.Size getHandleSize(double textLineHeight) => w.Size.square(space.s3);
  @override
  w.Offset getHandleAnchor(
    w.TextSelectionHandleType type,
    double textLineHeight,
  ) => w.Offset(
    type == w.TextSelectionHandleType.left
        ? space.s3
        : type == w.TextSelectionHandleType.right
        ? 0
        : space.s1_5,
    0,
  );
  @override
  w.Widget buildHandle(
    w.BuildContext context,
    w.TextSelectionHandleType type,
    double textLineHeight, [
    w.VoidCallback? onTap,
  ]) {
    final color = w.DefaultSelectionStyle.of(context).cursorColor;
    final radius = w.Radius.circular(space.s3);
    return OverlayRegion(
      outer: groups,
      child: w.GestureDetector(
        onTap: onTap,
        child: w.DecoratedBox(
          decoration: w.BoxDecoration(
            color: color,
            borderRadius: w.BorderRadius.only(
              topLeft: type == w.TextSelectionHandleType.right
                  ? w.Radius.zero
                  : radius,
              topRight: type == w.TextSelectionHandleType.left
                  ? w.Radius.zero
                  : radius,
              bottomLeft: radius,
              bottomRight: radius,
            ),
          ),
          child: w.SizedBox.square(dimension: space.s3),
        ),
      ),
    );
  }
}

w.Widget _editMenu(
  w.BuildContext context,
  w.EditableTextState state,
  AcmeThemeData theme,
) {
  if (w.SystemContextMenu.isSupportedByField(state)) {
    return w.SystemContextMenu.editableText(editableTextState: state);
  }
  return _selectionMenu(
    context,
    state.contextMenuAnchors,
    state.contextMenuButtonItems,
    theme,
  );
}

w.Widget _selectionMenu(
  w.BuildContext context,
  w.TextSelectionToolbarAnchors anchors,
  List<w.ContextMenuButtonItem> items,
  AcmeThemeData theme,
) {
  final labels = w.WidgetsLocalizations.of(context);
  return w.CustomSingleChildLayout(
    delegate: w.TextSelectionToolbarLayoutDelegate(
      anchorAbove: anchors.primaryAnchor,
      anchorBelow: anchors.secondaryAnchor ?? anchors.primaryAnchor,
    ),
    child: w.DecoratedBox(
      decoration: w.BoxDecoration(
        color: theme.colors.menuBackground,
        borderRadius: w.BorderRadius.circular(theme.radius.md),
        boxShadow: [theme.shadow.overlay.toBoxShadow()],
      ),
      child: w.Padding(
        padding: w.EdgeInsets.all(theme.space.s1),
        child: w.Wrap(
          children: [
            for (final item in items)
              if ((item.label ??
                      switch (item.kind) {
                        w.ContextMenuButtonKind.copy => labels.copyButtonLabel,
                        w.ContextMenuButtonKind.cut => labels.cutButtonLabel,
                        w.ContextMenuButtonKind.paste =>
                          labels.pasteButtonLabel,
                        w.ContextMenuButtonKind.selectAll =>
                          labels.selectAllButtonLabel,
                        _ => null,
                      })
                  case final label?)
                w.Semantics(
                  button: true,
                  child: w.GestureDetector(
                    onTap: item.onPressed,
                    child: w.Padding(
                      padding: w.EdgeInsets.all(theme.space.s2),
                      child: w.Text(
                        label,
                        style: theme.text(
                          theme.typography.label,
                          theme.colors.menuText,
                        ),
                      ),
                    ),
                  ),
                ),
          ],
        ),
      ),
    ),
  );
}

/// What is in it can be selected and copied: with the pointer, or with a long press and the handles
/// a field has.
///
/// The handles and the menu are drawn above the page, so without an [w.Overlay] around it the
/// texts stay as they are.
class SelectableContent extends w.StatelessWidget {
  const SelectableContent({super.key, required this.child});

  final w.Widget child;

  @override
  w.Widget build(w.BuildContext context) {
    if (w.Overlay.maybeOf(context) == null) return child;
    final theme = AcmeTheme.of(context);
    return w.SelectableRegion(
      selectionControls: _handlesFor(theme.space),
      contextMenuBuilder: (context, state) => _selectionMenu(
        context,
        state.contextMenuAnchors,
        state.contextMenuButtonItems,
        theme,
      ),
      child: child,
    );
  }
}
