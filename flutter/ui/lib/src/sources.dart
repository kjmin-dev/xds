import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:flutter/semantics.dart' show CustomSemanticsAction;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' hide Icon;

import 'badges.dart';
import 'choices.dart';
import 'defaults.dart';
import 'icon.dart';
import 'labels.dart';
import 'modals.dart';
import 'overlay_scope.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';
import 'tokens/types.dart';

/// Display variant of [Sources].
enum SourcesVariant { inline, list }

/// One cited source rendered by [Sources].
@immutable
final class SourceItem {
  const SourceItem({
    required this.id,
    required this.title,
    this.url,
    this.domain,
    this.snippet,
  });

  final String id;
  final String title;
  final String? url;
  final String? domain;
  final String? snippet;
}

String? _given(String? text) => text == null || text.isEmpty ? null : text;

/// Displays inline citation pills or an expandable list of cited references with title,
/// domain/URL, and optional snippet.
///
/// An inline citation with a domain or a snippet has a preview of its source: with a pointer
/// beside it, while the pointer or the focus is on it, and on touch in a [BottomSheet] after a
/// long press, which a screen reader reaches as an action named by the `preview` of the closest
/// [Labels]. A press calls [onSelect] on both.
class Sources extends StatelessWidget {
  const Sources({
    super.key,
    required this.label,
    required this.items,
    this.variant,
    this.onSelect,
  });

  final String label;
  final List<SourceItem> items;
  final SourcesVariant? variant;
  final ValueChanged<String>? onSelect;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final resolvedLabel = label.isNotEmpty ? label : labels.sources;
    final resolvedVariant =
        variant ??
        Defaults.of(context).sources.variant ??
        SourcesVariant.inline;

    return Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.region,
      label: resolvedLabel,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          // The region has this name already.
          ExcludeSemantics(
            child: Text(
              resolvedLabel,
              style: theme.text(theme.typography.label, c.textSecondary),
            ),
          ),
          if (resolvedVariant == SourcesVariant.inline)
            Wrap(
              spacing: theme.space.s2,
              runSpacing: theme.space.s2,
              children: [
                for (final (index, item) in items.indexed)
                  _Citation(
                    key: ValueKey(item.id),
                    index: index + 1,
                    item: item,
                    onSelect: onSelect,
                  ),
              ],
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: theme.space.s2,
              children: [
                for (final (index, item) in items.indexed)
                  _SourceRow(
                    index: index + 1,
                    item: item,
                    onTap: onSelect != null ? () => onSelect!(item.id) : null,
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

class _Citation extends StatefulWidget {
  const _Citation({
    super.key,
    required this.index,
    required this.item,
    required this.onSelect,
  });

  final int index;
  final SourceItem item;
  final ValueChanged<String>? onSelect;

  @override
  State<_Citation> createState() => _CitationState();
}

class _CitationState extends State<_Citation> {
  final _controller = MenuController();
  Timer? _wait;
  bool _hovered = false, _focused = false, _sheet = false;

  bool get _hasPreview =>
      _given(widget.item.domain) != null || _given(widget.item.snippet) != null;

  @override
  void didUpdateWidget(_Citation old) {
    super.didUpdateWidget(old);
    if (!_hasPreview && _controller.isOpen) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _hide());
    }
  }

  @override
  void dispose() {
    _wait?.cancel();
    FocusManager.instance.removeEarlyKeyEventHandler(_key);
    super.dispose();
  }

  void _show() {
    _wait?.cancel();
    if (mounted && _hasPreview && !_controller.isOpen) _controller.open();
  }

  void _hide() {
    _wait?.cancel();
    if (_controller.isOpen) _controller.close();
  }

  /// The pointer passes over a citation on its way elsewhere, and from it to its preview.
  void _hover(bool on) {
    _hovered = on;
    if (_focused) return;
    final motion = AcmeTheme.of(context).tokens.motion;
    _wait?.cancel();
    _wait = Timer(on ? motion.durationTooltipDelay : motion.durationFast, () {
      _hovered ? _show() : _hide();
    });
  }

  void _focus(bool on) {
    _focused = on;
    // A press gives the focus too, and is not a question about the source.
    if (on &&
        FocusManager.instance.highlightMode == FocusHighlightMode.traditional) {
      _show();
    } else if (!on && !_hovered) {
      _hide();
    }
  }

  // Before the focus hears it: the pointer opens a preview while the focus is anywhere, and
  // Escape closes the preview alone, not the dialog the citation is in.
  KeyEventResult _key(KeyEvent event) {
    if (event is! KeyDownEvent ||
        event.logicalKey != LogicalKeyboardKey.escape ||
        !_controller.isOpen) {
      return KeyEventResult.ignored;
    }
    _hide();
    return KeyEventResult.handled;
  }

  void _press() {
    if (widget.onSelect case final select?) {
      select(widget.item.id);
    } else {
      _open();
    }
  }

  void _open() {
    if (AcmeTheme.of(context).input == Input.pointer) {
      _show();
    } else {
      setState(() => _sheet = true);
    }
  }

  /// What the source says of itself, in the ink of what it is drawn on.
  Widget _source(Color domainInk, Color ink) {
    final theme = AcmeTheme.of(context);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: theme.space.s1,
      children: [
        if (_given(widget.item.domain) case final domain?)
          Text(domain, style: theme.text(theme.typography.footnote, domainInk)),
        if (_given(widget.item.snippet) case final snippet?)
          Text(snippet, style: theme.text(theme.typography.body, ink)),
      ],
    );
  }

  Widget _card(RawMenuOverlayInfo info, List<Object> around) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final rect = info.anchorRect, screen = info.overlaySize;
    final width = math.min(
      theme.space.s16 * 4,
      math.max(0.0, screen.width - 2 * theme.space.s4),
    );
    final left =
        (Directionality.of(context) == TextDirection.ltr
                ? rect.left
                : rect.right - width)
            .clamp(0.0, math.max(0.0, screen.width - width))
            .toDouble();
    final below = screen.height - rect.bottom - theme.space.s1;
    final above = rect.top - theme.space.s1;
    final up = below < theme.space.s16 * 3 && above > below;
    return Positioned(
      left: left,
      width: width,
      top: up ? null : rect.bottom,
      bottom: up ? screen.height - rect.top : null,
      child: OverlayRegion(
        outer: around,
        // The gap between the two is a part of it: the pointer crosses it to get here.
        child: MouseRegion(
          onEnter: (_) => _hover(true),
          onExit: (_) => _hover(false),
          child: Padding(
            padding: EdgeInsets.only(
              top: up ? 0 : theme.space.s1,
              bottom: up ? theme.space.s1 : 0,
            ),
            child: Container(
              constraints: BoxConstraints(
                maxHeight: math.max(0, up ? above : below),
              ),
              decoration: BoxDecoration(
                color: c.popoverBackground,
                border: Border.all(
                  color: c.popoverBorder,
                  width: theme.border.widthThin,
                ),
                borderRadius: BorderRadius.circular(theme.radius.lg),
                boxShadow: [theme.shadow.raised.toBoxShadow()],
              ),
              padding: EdgeInsets.all(theme.space.s3),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: theme.space.s1,
                  children: [
                    Text(
                      widget.item.title,
                      style: theme.text(
                        theme.typography.bodyStrong,
                        c.popoverTitle,
                      ),
                    ),
                    _source(c.popoverText, c.popoverText),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    final domain = _given(item.domain);
    final theme = AcmeTheme.of(context), c = theme.colors;
    final pointer = theme.input == Input.pointer;
    final press = widget.onSelect != null || _hasPreview ? _press : null;
    final citation = Semantics(
      container: true,
      excludeSemantics: true,
      button: true,
      enabled: press != null,
      label: ['${widget.index}', item.title, ?domain].join(', '),
      onTap: press,
      customSemanticsActions: _hasPreview
          ? {CustomSemanticsAction(label: Labels.of(context).preview): _open}
          : null,
      child: Chip(
        label: '[${widget.index}] ${domain ?? item.title}',
        onPressed: press,
        variant: ChipVariant.standard,
      ),
    );
    if (!pointer) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          GestureDetector(
            // The action above says it by name.
            excludeFromSemantics: true,
            onLongPress: _hasPreview
                ? () {
                    Feedback.forLongPress(context);
                    _open();
                  }
                : null,
            child: citation,
          ),
          BottomSheet(
            open: _sheet && _hasPreview,
            title: item.title,
            onClose: () => setState(() => _sheet = false),
            child: _source(c.textSecondary, c.textPrimary),
          ),
        ],
      );
    }
    final around = PressGroups.of(context);
    return RawMenuAnchor(
      controller: _controller,
      onOpen: () => FocusManager.instance.addEarlyKeyEventHandler(_key),
      onClose: () => FocusManager.instance.removeEarlyKeyEventHandler(_key),
      builder: (_, _, _) => MouseRegion(
        onEnter: (_) => _hover(true),
        onExit: (_) => _hover(false),
        child: Focus(
          canRequestFocus: false,
          skipTraversal: true,
          onFocusChange: _focus,
          child: citation,
        ),
      ),
      overlayBuilder: (_, info) => _card(info, around),
    );
  }
}

class _SourceRow extends StatelessWidget {
  const _SourceRow({required this.index, required this.item, this.onTap});

  final int index;
  final SourceItem item;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final corner = BorderRadius.circular(theme.radius.md);
    final host = _given(item.domain) ?? _given(item.url);
    final snippet = _given(item.snippet);

    final card = Container(
      padding: EdgeInsets.all(theme.space.s3),
      decoration: BoxDecoration(
        color: c.backgroundSurface,
        borderRadius: corner,
        border: Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: theme.space.s2,
        children: [
          Badge(label: '$index', tone: BadgeTone.neutral),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: theme.space.s1,
              children: [
                Text(
                  item.title,
                  style: theme.text(theme.typography.bodyStrong, c.textPrimary),
                ),
                if (host != null)
                  Text(
                    host,
                    style: theme.text(
                      theme.typography.footnote,
                      c.textSecondary,
                    ),
                  ),
                if (snippet != null)
                  Text(
                    snippet,
                    style: theme.text(theme.typography.detail, c.textSecondary),
                  ),
              ],
            ),
          ),
          if (onTap != null)
            Icon(
              IconName.externalLink,
              size: IconSize.sm,
              color: c.textSecondary,
            ),
        ],
      ),
    );

    return Semantics(
      container: true,
      excludeSemantics: true,
      button: onTap != null ? true : null,
      label: ['$index', item.title, ?host].join(', '),
      hint: snippet,
      onTap: onTap,
      child: onTap == null
          ? card
          : Pressable(
              onPressed: onTap,
              radius: corner,
              builder: (_, _) => card,
            ),
    );
  }
}
