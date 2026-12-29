import 'dart:math' as math;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/gestures.dart'
    show HitTestEntry, PointerDownEvent, PointerEvent, TapGestureRecognizer;
import 'package:flutter/rendering.dart' show SelectedContent;
import 'package:flutter/widgets.dart' hide Icon, Table, TableRow;

import 'arrival.dart';
import 'button.dart';
import 'code_block.dart';
import 'fields.dart';
import 'labels.dart';
import 'table.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Author role of a [Message].
enum MessageRole { user, assistant, system }

/// Feedback value recorded on a [Message].
enum MessageFeedback { up, down }

/// Renders a single conversation message with role-specific styling, streaming indicator, branch
/// navigation, and copy/regenerate/feedback actions.
class Message extends StatefulWidget {
  const Message({
    super.key,
    required this.role,
    required this.content,
    this.markdown = false,
    this.author,
    this.timestamp,
    this.streaming = false,
    this.branchIndex,
    this.branchCount,
    this.feedback,
    this.child,
    this.onBranchChanged,
    this.onLinkPress,
    this.onCopy,
    this.onRegenerate,
    this.onFeedback,
  });

  final MessageRole role;
  final String content;

  /// Draws [content] as Markdown: headings, lists, quotes, code, tables, links and emphasis. HTML
  /// in it stays text, a picture is a link to it, and only `http`, `https` and `mailto` addresses
  /// open.
  final bool markdown;
  final String? author;
  final String? timestamp;
  final bool streaming;
  final int? branchIndex;
  final int? branchCount;
  final MessageFeedback? feedback;
  final Widget? child;
  final ValueChanged<int>? onBranchChanged;

  /// Opens a link of a message in Markdown. Flutter cannot open an address without a plugin, so
  /// without this the text of a link is not one.
  final ValueChanged<String>? onLinkPress;
  final VoidCallback? onCopy;
  final VoidCallback? onRegenerate;
  final ValueChanged<MessageFeedback>? onFeedback;

  @override
  State<Message> createState() => _MessageState();
}

class _MessageState extends State<Message> {
  bool? _isNew;
  List<MarkdownBlock> _blocks = const [];
  String _said = '';

  @override
  void initState() {
    super.initState();
    _read();
  }

  @override
  void didUpdateWidget(Message old) {
    super.didUpdateWidget(old);
    if (old.content != widget.content || old.markdown != widget.markdown) {
      _read();
    }
  }

  void _read() {
    _blocks = widget.markdown ? markdownBlocks(widget.content) : const [];
    _said = markdownText(_blocks);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _isNew ??= Arrival.of(context);
  }

  @override
  Widget build(BuildContext context) {
    final Message(
      :role,
      :content,
      :markdown,
      :timestamp,
      :streaming,
      :branchIndex,
      :branchCount,
      :feedback,
      :child,
      :onBranchChanged,
      :onLinkPress,
      :onCopy,
      :onRegenerate,
      :onFeedback,
    ) = widget;
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final corner = BorderRadius.circular(theme.radius.md);

    final bgColor = switch (role) {
      MessageRole.user => c.messageUserBg,
      MessageRole.assistant => c.messageAssistantBg,
      MessageRole.system => c.backgroundBase,
    };
    final textColor = switch (role) {
      MessageRole.user => c.messageUserText,
      MessageRole.assistant => c.messageAssistantText,
      MessageRole.system => c.textSecondary,
    };

    final author = switch (widget.author) {
      final name? when name.isNotEmpty => name,
      _ => switch (role) {
        MessageRole.user => labels.user,
        MessageRole.assistant => labels.assistant,
        MessageRole.system => labels.system,
      },
    };
    final body = theme.text(theme.typography.body, textColor);
    // Once it is whole: a screen reader would start over with every word.
    final isNews = _isNew! && !streaming;

    final hasBranches =
        branchIndex != null && branchCount != null && branchCount > 1;
    final hasActions =
        hasBranches ||
        onCopy != null ||
        onRegenerate != null ||
        onFeedback != null;
    final rtl = Directionality.of(context) == TextDirection.rtl;

    return Container(
      padding: EdgeInsets.all(theme.space.s3),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: corner,
        border: Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          Row(
            spacing: theme.space.s2,
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    author,
                    style: theme.text(theme.typography.label, textColor),
                  ),
                ),
              ),
              if (timestamp != null && timestamp.isNotEmpty)
                Text(
                  timestamp,
                  style: theme.text(theme.typography.footnote, textColor),
                ),
            ],
          ),
          if (markdown)
            Semantics(
              container: true,
              explicitChildNodes: true,
              liveRegion: isNews,
              // What is said of a live region is its label, and not what is in it.
              label: isNews ? _said : null,
              child: SelectableContent(
                child: _MarkdownMessage(
                  blocks: _blocks,
                  color: textColor,
                  streaming: streaming,
                  onLinkPress: onLinkPress,
                ),
              ),
            )
          else if (content.isNotEmpty || streaming)
            Semantics(
              container: true,
              liveRegion: isNews,
              child: SelectableContent(
                child: Text.rich(
                  TextSpan(
                    text: content,
                    children: [
                      if (streaming)
                        WidgetSpan(
                          alignment: PlaceholderAlignment.middle,
                          child: _Cursor(color: textColor),
                        ),
                    ],
                  ),
                  style: body,
                ),
              ),
            ),
          ?child,
          if (hasActions)
            Wrap(
              spacing: theme.space.s1,
              runSpacing: theme.space.s1,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (hasBranches && onBranchChanged != null) ...[
                  IconButton(
                    icon: rtl ? IconName.chevronRight : IconName.chevronLeft,
                    label: labels.previousBranch,
                    onPressed: branchIndex > 0
                        ? () => onBranchChanged(branchIndex - 1)
                        : null,
                    disabled: branchIndex <= 0,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                  Text(
                    '${branchIndex + 1}/$branchCount',
                    style: theme.text(theme.typography.footnote, textColor),
                  ),
                  IconButton(
                    icon: rtl ? IconName.chevronLeft : IconName.chevronRight,
                    label: labels.nextBranch,
                    onPressed: branchIndex < branchCount - 1
                        ? () => onBranchChanged(branchIndex + 1)
                        : null,
                    disabled: branchIndex >= branchCount - 1,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                ],
                if (onCopy != null)
                  IconButton(
                    icon: IconName.copy,
                    label: labels.copy,
                    onPressed: onCopy,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                if (onRegenerate != null)
                  IconButton(
                    icon: IconName.rotateCcw,
                    label: labels.regenerate,
                    onPressed: onRegenerate,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                if (onFeedback != null) ...[
                  IconButton(
                    icon: IconName.thumbsUp,
                    label: labels.helpful,
                    onPressed: () => onFeedback(MessageFeedback.up),
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                    selected: feedback == MessageFeedback.up,
                  ),
                  IconButton(
                    icon: IconName.thumbsDown,
                    label: labels.notHelpful,
                    onPressed: () => onFeedback(MessageFeedback.down),
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                    selected: feedback == MessageFeedback.down,
                  ),
                ],
              ],
            ),
        ],
      ),
    );
  }
}

/// Shows that more of the message is coming. It pulses, and stays still when less motion was asked
/// for.
class _Cursor extends StatefulWidget {
  const _Cursor({required this.color});
  final Color color;

  @override
  State<_Cursor> createState() => _CursorState();
}

class _CursorState extends State<_Cursor> with SingleTickerProviderStateMixin {
  late final _pulse = AnimationController(vsync: this);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final theme = AcmeTheme.of(context);
    if (theme.reducedMotion) {
      _pulse
        ..stop()
        ..value = 0;
    } else if (!_pulse.isAnimating ||
        _pulse.duration != theme.motion.durationPulse) {
      _pulse
        ..duration = theme.motion.durationPulse
        ..repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return RepaintBoundary(
      child: FadeTransition(
        opacity: Tween<double>(begin: 1, end: .2).animate(_pulse),
        child: Container(
          margin: EdgeInsetsDirectional.only(start: theme.space.s0_5),
          width: theme.space.s1_5,
          height: theme.space.s4,
          decoration: BoxDecoration(
            color: widget.color,
            borderRadius: BorderRadius.circular(theme.border.widthThick),
          ),
        ),
      ),
    );
  }
}

/// The blocks of a message in Markdown.
class _MarkdownMessage extends StatefulWidget {
  const _MarkdownMessage({
    required this.blocks,
    required this.color,
    required this.streaming,
    required this.onLinkPress,
  });
  final List<MarkdownBlock> blocks;
  final Color color;
  final bool streaming;
  final ValueChanged<String>? onLinkPress;

  @override
  State<_MarkdownMessage> createState() => _MarkdownMessageState();
}

class _MarkdownMessageState extends State<_MarkdownMessage> {
  final _lines = _LinesDelegate();

  @override
  void dispose() {
    _lines.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final blocks = _MarkdownBlocks(
      blocks: widget.blocks,
      color: widget.color,
      streaming: widget.streaming,
      onLinkPress: widget.onLinkPress,
      spacing: AcmeTheme.of(context).space.s3,
    );
    if (SelectionContainer.maybeOf(context) == null) return blocks;
    return SelectionContainer(delegate: _lines, child: blocks);
  }
}

/// Copies each text of a selection on a line of its own, where Flutter runs them together.
class _LinesDelegate extends StaticSelectionContainerDelegate {
  @override
  SelectedContent? getSelectedContent() {
    final lines = [
      for (final text in selectables) ?text.getSelectedContent()?.plainText,
    ];
    return lines.isEmpty ? null : SelectedContent(plainText: lines.join('\n'));
  }
}

/// Blocks one under another, with the cursor at the end of the last while more is coming.
class _MarkdownBlocks extends StatelessWidget {
  const _MarkdownBlocks({
    required this.blocks,
    required this.color,
    required this.streaming,
    required this.onLinkPress,
    required this.spacing,
  });
  final List<MarkdownBlock> blocks;
  final Color color;
  final bool streaming;
  final ValueChanged<String>? onLinkPress;
  final double spacing;

  @override
  Widget build(BuildContext context) {
    final holds = blocks.lastOrNull?.holdsCursor ?? false;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: spacing,
      children: [
        for (final (index, block) in blocks.indexed)
          _block(
            context,
            block,
            streaming: streaming && holds && index == blocks.length - 1,
          ),
        if (streaming && !holds) _line(context, const [], streaming: true),
      ],
    );
  }

  Widget _line(
    BuildContext context,
    List<MarkdownRun> runs, {
    required bool streaming,
    TextStyle? role,
  }) => _MarkdownLine(
    runs: runs,
    role: role ?? AcmeTheme.of(context).typography.body,
    color: color,
    streaming: streaming,
    onLinkPress: onLinkPress,
  );

  Widget _inside(
    List<MarkdownBlock> blocks, {
    required bool streaming,
    required double spacing,
  }) => _MarkdownBlocks(
    blocks: blocks,
    color: color,
    streaming: streaming,
    onLinkPress: onLinkPress,
    spacing: spacing,
  );

  Widget _block(
    BuildContext context,
    MarkdownBlock block, {
    required bool streaming,
  }) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    switch (block) {
      case MarkdownParagraph(:final runs):
        return _line(context, runs, streaming: streaming);
      case MarkdownHeading(:final level, :final runs):
        return Semantics(
          header: true,
          child: _line(
            context,
            runs,
            streaming: streaming,
            role: level == 1
                ? theme.typography.heading
                : theme.typography.bodyStrong,
          ),
        );
      case MarkdownCode(:final language, :final text):
        return CodeBlock(code: text, language: language);
      case MarkdownQuote(:final blocks):
        return Container(
          padding: EdgeInsetsDirectional.only(start: theme.space.s3),
          decoration: BoxDecoration(
            border: BorderDirectional(
              start: BorderSide(
                color: c.borderStrong,
                width: theme.border.widthThick,
              ),
            ),
          ),
          child: _inside(blocks, streaming: streaming, spacing: theme.space.s2),
        );
      case MarkdownList(:final start, :final items):
        final style = theme.text(theme.typography.body, color);
        // The numbers take the room of the last, so that the items start on one line.
        var room = theme.space.s6;
        if (start != null) {
          final last = TextPainter(
            text: TextSpan(text: '${start + items.length - 1}.', style: style),
            textDirection: Directionality.of(context),
            textScaler: MediaQuery.textScalerOf(context),
          )..layout();
          room = math.max(room, last.width + theme.space.s2);
          last.dispose();
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          spacing: theme.space.s1,
          children: [
            for (final (index, item) in items.indexed)
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // A mark is no part of what the item says, and is not copied with it.
                  SelectionContainer.disabled(
                    child: Container(
                      constraints: BoxConstraints(minWidth: room),
                      padding: EdgeInsetsDirectional.only(end: theme.space.s2),
                      alignment: AlignmentDirectional.topEnd,
                      // A number says where the item is; a dot says nothing.
                      child: start == null
                          ? ExcludeSemantics(child: Text('•', style: style))
                          : Text('${start + index}.', style: style),
                    ),
                  ),
                  Expanded(
                    child: _inside(
                      item,
                      streaming: streaming && index == items.length - 1,
                      spacing: theme.space.s1,
                    ),
                  ),
                ],
              ),
          ],
        );
      case MarkdownRule():
        return ColoredBox(
          color: c.borderStrong,
          child: SizedBox(height: theme.border.widthThin),
        );
      case MarkdownTable(:final ends, :final header, :final rows):
        return Table(
          label: header.join(', '),
          columns: [
            for (final (index, label) in header.indexed)
              TableColumn(key: '$index', label: label, end: ends[index]),
          ],
          rows: [
            for (final (index, cells) in rows.indexed)
              TableRow(id: '$index', cells: cells),
          ],
        );
    }
  }
}

/// A paragraph or a heading: one text, which wraps and is selected as one.
class _MarkdownLine extends StatefulWidget {
  const _MarkdownLine({
    required this.runs,
    required this.role,
    required this.color,
    required this.streaming,
    required this.onLinkPress,
  });
  final List<MarkdownRun> runs;
  final TextStyle role;
  final Color color;
  final bool streaming;
  final ValueChanged<String>? onLinkPress;

  @override
  State<_MarkdownLine> createState() => _MarkdownLineState();
}

class _MarkdownLineState extends State<_MarkdownLine> {
  /// What takes the presses on each link, however many pieces its text has. They are the same as
  /// long as the text is, which is then not laid out again.
  final _presses = <TapGestureRecognizer>[];
  int? _pressed, _hovered;

  @override
  void didUpdateWidget(_MarkdownLine old) {
    super.didUpdateWidget(old);
    if (!listEquals(old.runs, widget.runs)) _forget();
  }

  @override
  void dispose() {
    _forget();
    super.dispose();
  }

  void _forget() {
    for (final press in _presses) {
      press.dispose();
    }
    _presses.clear();
    _pressed = _hovered = null;
  }

  TapGestureRecognizer _press(int link, String href) {
    if (link == _presses.length) {
      _presses.add(
        TapGestureRecognizer()
          ..onTapDown = ((_) => setState(() => _pressed = link))
          ..onTapUp = ((_) => setState(() => _pressed = null))
          ..onTapCancel = (() => setState(() => _pressed = null))
          ..onTap = (() => widget.onLinkPress?.call(href)),
      );
    }
    return _presses[link];
  }

  /// The pieces of the link that starts with the one at [index].
  List<MarkdownRun> _linkFrom(int index) => [
    ...widget.runs
        .skip(index)
        .takeWhile((run) => run.href == widget.runs[index].href),
  ];

  void _hover(int link, {required bool over}) {
    if (!mounted || (!over && _hovered != link)) return;
    setState(() => _hovered = over ? link : null);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final mono = theme.font.familyMono;
    // As much smaller than its line as code is than a text of its own.
    final codeSize =
        widget.role.fontSize! *
        theme.typography.detail.fontSize! /
        theme.typography.body.fontSize!;
    final spans = <InlineSpan>[];
    var link = -1;
    String? href;
    for (final (index, run) in widget.runs.indexed) {
      final starts = run.href != href;
      if (run.href != null && starts) link++;
      href = run.href;
      // Without the app nothing opens it, and it is text.
      final opens = run.href != null && widget.onLinkPress != null;
      final at = link;
      final color = !opens
          ? null
          : _pressed == at
          ? c.linkTextPressed
          : _hovered == at
          ? c.linkTextHover
          : c.linkText;
      final style = TextStyle(
        color: color,
        fontWeight: run.bold ? theme.typography.bodyStrong.fontWeight : null,
        fontStyle: run.italic ? FontStyle.italic : null,
        fontFamily: run.code ? mono.firstOrNull : null,
        fontFamilyFallback: run.code && mono.length > 1
            ? mono.sublist(1)
            : null,
        fontSize: run.code ? codeSize : null,
        decoration: opens || run.strike
            ? TextDecoration.combine([
                if (opens) TextDecoration.underline,
                if (run.strike) TextDecoration.lineThrough,
              ])
            : null,
        decorationColor: color,
      );
      spans.add(
        opens
            ? _LinkSpan(
                press: _press(at, href!),
                // One link is one to assistive technology, however many pieces its text has: the
                // first says it all, and the others nothing.
                says: starts ? _saidBy(_linkFrom(index)) : null,
                text: run.text,
                style: style,
                onEnter: (_) => _hover(at, over: true),
                onExit: (_) => _hover(at, over: false),
              )
            : TextSpan(text: run.text, style: style),
      );
    }
    return Text.rich(
      TextSpan(
        children: [
          ...spans,
          if (widget.streaming)
            WidgetSpan(
              alignment: PlaceholderAlignment.middle,
              child: _Cursor(color: widget.color),
            ),
        ],
      ),
      style: theme.text(widget.role, widget.color),
    );
  }
}

/// A piece of the text of a link. Flutter makes a link of its own of every span that takes
/// presses, so only the first of a link's is one to it, and the others pass their presses on.
class _LinkSpan extends TextSpan {
  const _LinkSpan({
    required this.press,
    required String? says,
    super.text,
    super.style,
    super.onEnter,
    super.onExit,
  }) : super(
         recognizer: says == null ? null : press,
         semanticsLabel: says ?? '',
         mouseCursor: SystemMouseCursors.click,
       );
  final TapGestureRecognizer press;

  @override
  void handleEvent(PointerEvent event, HitTestEntry entry) {
    if (event is PointerDownEvent) press.addPointer(event);
  }
}

/// A piece of a line and how it is drawn. [href] is where the text leads: an address with `http`,
/// `https` or `mailto`, and no other.
typedef MarkdownRun = ({
  String text,
  bool bold,
  bool italic,
  bool strike,
  bool code,
  String? href,
});

/// A block of a message in Markdown.
sealed class MarkdownBlock {
  const MarkdownBlock();

  /// Whether the cursor of a message that streams in goes on after the text of this block.
  bool get holdsCursor => switch (this) {
    MarkdownParagraph() || MarkdownHeading() => true,
    MarkdownQuote(:final blocks) => blocks.isNotEmpty,
    MarkdownList(:final items) => items.lastOrNull?.isNotEmpty ?? false,
    MarkdownCode() || MarkdownRule() || MarkdownTable() => false,
  };
}

class MarkdownParagraph extends MarkdownBlock {
  const MarkdownParagraph(this.runs);
  final List<MarkdownRun> runs;
}

class MarkdownHeading extends MarkdownBlock {
  const MarkdownHeading(this.level, this.runs);
  final int level;
  final List<MarkdownRun> runs;
}

class MarkdownCode extends MarkdownBlock {
  const MarkdownCode(this.language, this.text);
  final String? language;
  final String text;
}

class MarkdownQuote extends MarkdownBlock {
  const MarkdownQuote(this.blocks);
  final List<MarkdownBlock> blocks;
}

class MarkdownList extends MarkdownBlock {
  const MarkdownList(this.start, this.items);

  /// The number of the first item, in a list that is numbered.
  final int? start;
  final List<List<MarkdownBlock>> items;
}

class MarkdownRule extends MarkdownBlock {
  const MarkdownRule();
}

class MarkdownTable extends MarkdownBlock {
  const MarkdownTable(this.ends, this.header, this.rows);

  /// Of each column, whether its cells are at the end of it.
  final List<bool> ends;
  final List<String> header;
  final List<List<String>> rows;
}

/// How deep quotes, lists and marks may go in each other.
const _maxDepth = 8;
const _maxAddress = 2048;

/// A row has every column of its table, so few characters ask for as many cells as they like.
const _maxColumns = 64;

final _word = RegExp(r'[\p{L}\p{N}_]', unicode: true);
final _punctuation = RegExp(r'[!-/:-@\[-`{-~]');

/// White space as the other clients have it. Outside the text there is nothing but it.
bool _isSpace(String text, int at) {
  if (at < 0 || at >= text.length) return true;
  final unit = text.codeUnitAt(at);
  return unit == 0x20 ||
      (unit >= 0x09 && unit <= 0x0d) ||
      unit == 0xa0 ||
      unit == 0x1680 ||
      (unit >= 0x2000 && unit <= 0x200a) ||
      unit == 0x2028 ||
      unit == 0x2029 ||
      unit == 0x202f ||
      unit == 0x205f ||
      unit == 0x3000 ||
      unit == 0xfeff;
}

String _at(String text, int at) => at >= 0 && at < text.length ? text[at] : '';

bool _isWord(String text, int at) => _word.hasMatch(_at(text, at));

int _skipSpace(String text, int from) {
  var end = from;
  while (end < text.length && _isSpace(text, end)) {
    end++;
  }
  return end;
}

String _strip(String text) {
  final start = _skipSpace(text, 0);
  var end = text.length;
  while (end > start && _isSpace(text, end - 1)) {
    end--;
  }
  return text.substring(start, end);
}

/// How many times [char] is repeated from [at].
int _runLength(String text, int at, String char) {
  var end = at;
  while (end < text.length && text[end] == char) {
    end++;
  }
  return end - at;
}

/// Where the address from [from] ends: at a space or at an angle bracket.
int _addressEnd(String text, int from) {
  var end = from;
  while (end < text.length &&
      !_isSpace(text, end) &&
      text[end] != '<' &&
      text[end] != '>') {
    end++;
  }
  return end;
}

/// How long the first of [schemes] is that [text] has at [at], in whichever case, or null.
int? _scheme(String text, int at, List<String> schemes) {
  for (final scheme in schemes) {
    final end = at + scheme.length;
    if (end <= text.length && text.substring(at, end).toLowerCase() == scheme) {
      return scheme.length;
    }
  }
  return null;
}

const _web = ['https://', 'http://'];

bool _isSafeAddress(String address) {
  final start = _scheme(address, 0, const [..._web, 'mailto:']);
  return start != null &&
      address.length > start &&
      _addressEnd(address, 0) == address.length;
}

/// Where the code that opens with [length] backticks at [at] closes, or null.
int? _codeEnd(String text, int at, int length) {
  for (var i = at + length; i < text.length;) {
    final run = _runLength(text, i, '`');
    if (run == length) return i;
    i += math.max(run, 1);
  }
  return null;
}

/// Where what opens with [length] of [mark] before [from] closes, or null.
int? _emphasisEnd(String text, int from, String mark, int length) {
  for (var i = from; i < text.length;) {
    final char = text[i];
    if (char == r'\') {
      i += 2;
    } else if (char == '`') {
      final run = _runLength(text, i, '`');
      i = (_codeEnd(text, i, run) ?? i) + run;
    } else if (char == mark) {
      final run = _runLength(text, i, mark);
      final closes =
          !_isSpace(text, i - 1) && (mark != '_' || !_isWord(text, i + run));
      // Of a longer run the inner emphasis takes the first ones: `**a *b***`.
      if (closes && run >= length && i + run - length > from) {
        return i + run - length;
      }
      i += run;
    } else {
      i++;
    }
  }
  return null;
}

/// The text and the address of a link whose text opens at [at] with `[`, and where it ends.
({String label, String href, int end})? _linkAt(String text, int at) {
  var depth = 0;
  var close = at;
  for (; close < text.length; close++) {
    if (text[close] == r'\') {
      close++;
    } else if (text[close] == '[') {
      if (++depth > _maxDepth) return null;
    } else if (text[close] == ']' && --depth == 0) {
      break;
    }
  }
  if (_at(text, close + 1) != '(') return null;
  final start = close + 2 + _runLength(text, close + 2, ' ');
  // An address may hold brackets of its own: `…/Rust_(language)`.
  var open = 0;
  var end = start;
  for (; !_isSpace(text, end); end++) {
    // No address goes on for this long, and looking for its end would for each that does not end.
    if (open > _maxDepth || end - start > _maxAddress) return null;
    if (text[end] == '(') {
      open++;
    } else if (text[end] == ')' && --open < 0) {
      break;
    }
  }
  var after = _skipSpace(text, end);
  final quote = _at(text, after);
  if (after > end && (quote == '"' || quote == "'")) {
    final title = text.indexOf(quote, after + 1);
    if (title < 0) return null;
    after = _skipSpace(text, title + 1);
  }
  if (_at(text, after) != ')') return null;
  final href = text.substring(start, end);
  final bracketed =
      href.length > 1 && href.startsWith('<') && href.endsWith('>');
  return (
    label: text.substring(at + 1, close),
    href: bracketed ? href.substring(1, href.length - 1) : href,
    end: after + 1,
  );
}

/// The address of the web that starts at [at], which ends before the punctuation of its sentence.
String? _bareAddress(String text, int at) {
  final scheme = _scheme(text, at, _web);
  if (scheme == null) return null;
  final start = at + scheme;
  var end = _addressEnd(text, start);
  while (end > start && '.,:;!?\'")]*_~`'.contains(text[end - 1])) {
    end--;
  }
  return end > start ? text.substring(at, end) : null;
}

MarkdownRun _run(
  MarkdownRun style,
  String text, {
  bool? bold,
  bool? italic,
  bool? strike,
  bool? code,
  String? href,
}) => (
  text: text,
  bold: bold ?? style.bold,
  italic: italic ?? style.italic,
  strike: strike ?? style.strike,
  code: code ?? style.code,
  href: href ?? style.href,
);

const MarkdownRun _plain = (
  text: '',
  bold: false,
  italic: false,
  strike: false,
  code: false,
  href: null,
);

/// The pieces of a [text], drawn as [style] is. What is further than [_maxDepth] marks deep stays
/// text, so that no message can ask for more than the reader can hold.
List<MarkdownRun> _markdownRuns(
  String text, [
  MarkdownRun style = _plain,
  int depth = 0,
]) {
  if (depth > _maxDepth) return [if (text.isNotEmpty) _run(style, text)];
  // The marks that nothing closes from here on, which are not looked for again.
  final unclosed = <(String, int)>{};
  final runs = <MarkdownRun>[];
  final plain = StringBuffer();
  void flush() {
    if (plain.isNotEmpty) runs.add(_run(style, plain.toString()));
    plain.clear();
  }

  int? closing(String mark, int length, int? Function() find) {
    if (unclosed.contains((mark, length))) return null;
    final end = find();
    if (end == null) unclosed.add((mark, length));
    return end;
  }

  var at = 0;
  while (at < text.length) {
    final char = text[at];
    final next = _at(text, at + 1);
    if (char == r'\' && _punctuation.hasMatch(next)) {
      plain.write(next);
      at += 2;
      continue;
    }
    if (char == '`') {
      final length = _runLength(text, at, '`');
      final end = closing('`', length, () => _codeEnd(text, at, length));
      if (end == null) {
        plain.write(text.substring(at, at + length));
        at += length;
        continue;
      }
      flush();
      final code = text.substring(at + length, end).replaceAll('\n', ' ');
      // A space on both sides is there to keep a backtick of the code from the quotes.
      final padded =
          code.startsWith(' ') &&
          code.endsWith(' ') &&
          _runLength(code, 0, ' ') < code.length;
      final inner = padded ? code.substring(1, code.length - 1) : code;
      if (inner.isNotEmpty) runs.add(_run(style, inner, code: true));
      at = end + length;
      continue;
    }
    // A picture is not loaded, which would tell its server that the message was read: its text is
    // a link to it.
    final link = char == '!' && next == '['
        ? _linkAt(text, at + 1)
        : char == '['
        ? _linkAt(text, at)
        : null;
    if (link != null) {
      flush();
      final href = _isSafeAddress(link.href) ? link.href : null;
      final label = link.label.isEmpty ? link.href : link.label;
      runs.addAll(_markdownRuns(label, _run(style, '', href: href), depth + 1));
      at = link.end;
      continue;
    }
    if (char == '<') {
      final end = _addressEnd(text, at + 1);
      final address = text.substring(at + 1, end);
      if (_at(text, end) == '>' && _isSafeAddress(address)) {
        flush();
        final hidden = _scheme(address, 0, const ['mailto:']) ?? 0;
        runs.add(_run(style, address.substring(hidden), href: address));
        at = end + 1;
        continue;
      }
    }
    if ((char == 'h' || char == 'H') &&
        style.href == null &&
        !_isWord(text, at - 1)) {
      if (_bareAddress(text, at) case final address?) {
        flush();
        runs.add(_run(style, address, href: address));
        at += address.length;
        continue;
      }
    }
    if (char == '*' || char == '_' || char == '~') {
      final length = _runLength(text, at, char);
      final opens =
          !_isSpace(text, at + length) &&
          (char != '_' || !_isWord(text, at - 1));
      final taken = char != '~'
          ? math.min(length, 3)
          : length == 2
          ? 2
          : 0;
      final end = opens && taken > 0
          ? closing(
              char,
              taken,
              () => _emphasisEnd(text, at + taken, char, taken),
            )
          : null;
      if (end == null) {
        plain.write(text.substring(at, at + length));
        at += length;
        continue;
      }
      flush();
      final inner = _run(
        style,
        '',
        strike: style.strike || char == '~',
        bold: style.bold || (char != '~' && taken != 1),
        italic: style.italic || (char != '~' && taken != 2),
      );
      runs.addAll(
        _markdownRuns(text.substring(at + taken, end), inner, depth + 1),
      );
      at = end + taken;
      continue;
    }
    plain.write(char);
    at++;
  }
  flush();
  return runs;
}

/// The line after the spaces that a mark may have before it, which are three, or null.
String? _unindented(String line) {
  final spaces = _runLength(line, 0, ' ');
  return spaces > 3 ? null : line.substring(spaces);
}

({String mark, int length, String? language})? _fence(String indented) {
  final line = _unindented(indented);
  if (line == null || !(line.startsWith('```') || line.startsWith('~~~'))) {
    return null;
  }
  final length = _runLength(line, 0, line[0]);
  final info = _strip(line.substring(length));
  if (info.contains('`')) return null;
  var end = 0;
  while (!_isSpace(info, end)) {
    end++;
  }
  return (
    mark: line[0],
    length: length,
    language: end == 0 ? null : info.substring(0, end),
  );
}

bool _closes(String indented, String mark, int length) {
  final line = _unindented(indented);
  if (line == null) return false;
  final closing = _runLength(line, 0, mark);
  return closing >= length && _skipSpace(line, closing) == line.length;
}

/// The level of a heading and its text, which may be closed by as many marks as one likes.
({int level, String text})? _heading(String indented) {
  final line = _unindented(indented);
  if (line == null) return null;
  final level = _runLength(line, 0, '#');
  if (level < 1 || level > 6 || (line.length > level && line[level] != ' ')) {
    return null;
  }
  final text = _strip(line.substring(level));
  var open = text.length;
  while (open > 0 && text[open - 1] == '#') {
    open--;
  }
  final closed = open == 0 || (open < text.length && text[open - 1] == ' ');
  return (level: level, text: closed ? _strip(text.substring(0, open)) : text);
}

bool _isRule(String indented) {
  final line = _unindented(indented);
  if (line == null || line.isEmpty || !'-*_'.contains(line[0])) return false;
  var marks = 0;
  for (var i = 0; i < line.length; i++) {
    if (line[i] == line[0]) {
      marks++;
    } else if (!_isSpace(line, i)) {
      return false;
    }
  }
  return marks >= 3;
}

/// What a line quotes, or null for one that quotes nothing.
String? _quoted(String indented) {
  final line = _unindented(indented);
  if (line == null || !line.startsWith('>')) return null;
  return line.substring(line.startsWith('> ') ? 2 : 1);
}

/// The mark that starts an item: a bullet, or the number of a list that has them. [length] is how
/// much of the line comes before the item's text, and [spaced] whether anything follows the mark.
typedef _Item = ({String? bullet, String number, int length, bool spaced});

_Item? _item(String indented) {
  final line = _unindented(indented);
  if (line == null || line.isEmpty) return null;
  var digits = 0;
  while (digits < line.length && '0123456789'.contains(line[digits])) {
    digits++;
  }
  final bullet = '-*+'.contains(line[0]) ? line[0] : null;
  final int mark;
  if (bullet != null) {
    mark = 1;
  } else if (digits >= 1 &&
      digits <= 9 &&
      (_at(line, digits) == '.' || _at(line, digits) == ')')) {
    mark = digits + 1;
  } else {
    return null;
  }
  final spaces = _runLength(line, mark, ' ');
  if (spaces == 0 && line.length > mark) return null;
  return (
    bullet: bullet,
    number: line.substring(0, digits),
    length: indented.length - line.length + mark + spaces,
    spaced: spaces > 0,
  );
}

String _without(String text, String mark) {
  final start = text.startsWith(mark) ? 1 : 0;
  final end = text.length > start && text.endsWith(mark)
      ? text.length - 1
      : text.length;
  return text.substring(start, end);
}

/// Whether the line parts the names of the columns of a table from its rows.
bool _isDivider(String line) =>
    _without(_strip(line), '|').split('|').every((cell) {
      final dashes = _without(_strip(cell), ':');
      return dashes.isNotEmpty && _runLength(dashes, 0, '-') == dashes.length;
    });

/// The cells of a row of a table: between the bars that are not escaped.
List<String> _cells(String line) {
  final stripped = _strip(line);
  final text = stripped.startsWith('|') ? stripped.substring(1) : stripped;
  final found = <String>[];
  final cell = StringBuffer();
  for (var i = 0; i < text.length; i++) {
    if (text[i] == r'\' && _at(text, i + 1) == '|') {
      cell.write('|');
      i++;
    } else if (text[i] == '|') {
      found.add(cell.toString());
      cell.clear();
    } else {
      cell.write(text[i]);
    }
  }
  if (_strip(cell.toString()).isNotEmpty || !text.endsWith('|')) {
    found.add(cell.toString());
  }
  // A cell is text, as everywhere in a table.
  return [for (final one in found) _saidBy(_markdownRuns(_strip(one)))];
}

/// The blocks of a message written in Markdown: what agents write of CommonMark and of GitHub's
/// tables. HTML stays text, and so does whatever is not closed yet while the message streams in.
/// The other clients read the same, which `design/markdown-cases.json` holds them to.
List<MarkdownBlock> markdownBlocks(String content) => _Reader(
  content
      .replaceAll('\r\n', '\n')
      .replaceAll('\r', '\n')
      .replaceAll('\t', '    ')
      .split('\n'),
  0,
).blocks();

/// Reads [lines] from the first to the last, [depth] quotes and lists deep.
class _Reader {
  _Reader(this.lines, this.depth);
  final List<String> lines;
  final int depth;
  int _next = 0;

  bool _isBlank(int at) =>
      at >= lines.length || _skipSpace(lines[at], 0) == lines[at].length;

  List<MarkdownBlock> blocks() {
    final blocks = <MarkdownBlock>[];
    final paragraph = <String>[];
    void flush() {
      // A line of its own stays one: people and agents end one where they mean it.
      if (paragraph.isNotEmpty) {
        blocks.add(MarkdownParagraph(_markdownRuns(paragraph.join('\n'))));
      }
      paragraph.clear();
    }

    while (_next < lines.length) {
      if (_isBlank(_next)) {
        flush();
        _next++;
        continue;
      }
      if (_blockHere(inParagraph: paragraph.isNotEmpty) case final block?) {
        flush();
        blocks.add(block);
      } else {
        paragraph.add(_strip(lines[_next++]));
      }
    }
    flush();
    return blocks;
  }

  /// The block that the next line starts, which is then read to its end, or null for a line of
  /// text.
  MarkdownBlock? _blockHere({required bool inParagraph}) {
    final line = lines[_next];
    if (_fence(line) case (:final mark, :final length, :final language)?) {
      final inside = <String>[];
      _next++;
      while (_next < lines.length && !_closes(lines[_next], mark, length)) {
        inside.add(lines[_next++]);
      }
      _next++;
      return MarkdownCode(language, inside.join('\n'));
    }
    if (_heading(line) case (:final level, :final text)?) {
      _next++;
      return MarkdownHeading(level, _markdownRuns(text));
    }
    if (_isRule(line)) {
      _next++;
      return const MarkdownRule();
    }
    if (depth < _maxDepth) {
      if (_quoted(line) != null) return _quote();
      final item = _item(line);
      // Within a paragraph a number starts a list only at one, so that a year does not.
      if (item != null &&
          (!inParagraph ||
              (item.spaced && (item.bullet != null || item.number == '1')))) {
        return _list(item);
      }
    }
    return inParagraph ? null : _table();
  }

  MarkdownBlock _quote() {
    final inside = <String>[];
    while (_next < lines.length) {
      final quoted = _quoted(lines[_next]);
      if (quoted == null) break;
      inside.add(quoted);
      _next++;
    }
    return MarkdownQuote(_Reader(inside, depth + 1).blocks());
  }

  MarkdownBlock _list(_Item first) {
    final items = <List<MarkdownBlock>>[];
    while (_next < lines.length) {
      final item = _item(lines[_next]);
      if (item == null ||
          item.bullet != first.bullet ||
          _isRule(lines[_next])) {
        break;
      }
      items.add(_Reader(_itemLines(item), depth + 1).blocks());
      while (_next < lines.length && _isBlank(_next)) {
        _next++;
      }
    }
    return MarkdownList(int.tryParse(first.number), items);
  }

  /// The lines of the item that starts here, without what they are moved in by.
  List<String> _itemLines(_Item item) {
    final indent = item.length + (item.spaced ? 0 : 1);
    final inside = [lines[_next++].substring(item.length)];
    for (; _next < lines.length; _next++) {
      final next = lines[_next];
      final room = _skipSpace(next, 0);
      if (_isBlank(_next)) {
        // A line between items, or in one that goes on after it.
        if (_isBlank(_next + 1)) break;
        inside.add('');
      } else if (room >= math.min(indent, 2) ||
          (room > 0 && _item(next.substring(room)) != null)) {
        inside.add(next.substring(math.min(room, indent)));
      } else if (_item(next) != null ||
          _isBlank(_next - 1) ||
          _fence(next) != null ||
          _heading(next) != null ||
          _quoted(next) != null ||
          _isRule(next)) {
        break;
      } else {
        inside.add(next);
      }
    }
    return inside;
  }

  MarkdownBlock? _table() {
    if (!lines[_next].contains('|') ||
        _next + 1 >= lines.length ||
        !_isDivider(lines[_next + 1])) {
      return null;
    }
    final header = _cells(lines[_next]);
    final ends = [
      for (final mark in _cells(lines[_next + 1])) mark.endsWith(':'),
    ];
    if (header.length != ends.length || header.length > _maxColumns) {
      return null;
    }
    _next += 2;
    final rows = <List<String>>[];
    while (_next < lines.length && lines[_next].contains('|')) {
      final row = _cells(lines[_next++]);
      rows.add([
        for (var i = 0; i < header.length; i++) i < row.length ? row[i] : '',
      ]);
    }
    return MarkdownTable(ends, header, rows);
  }
}

String _saidBy(List<MarkdownRun> runs) =>
    [for (final run in runs) run.text].join();

/// What a message in Markdown says, without its marks: for a screen reader, or to copy.
String markdownText(List<MarkdownBlock> blocks) => [
  for (final block in blocks)
    ...switch (block) {
      MarkdownParagraph(:final runs) => [_saidBy(runs)],
      MarkdownHeading(:final runs) => [_saidBy(runs)],
      MarkdownCode(:final text) => [text],
      MarkdownQuote(:final blocks) => [markdownText(blocks)],
      MarkdownList(:final items) => items.map(markdownText),
      MarkdownTable(:final header, :final rows) => [
        for (final row in [header, ...rows]) row.join(' '),
      ],
      // A rule says nothing.
      MarkdownRule() => const <String>[],
    },
].join('\n');
