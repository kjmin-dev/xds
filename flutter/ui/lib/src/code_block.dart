import 'package:flutter/widgets.dart' hide Icon;

import 'copy_button.dart';
import 'fields.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// A monospace code block with optional header, language badge, line numbers, and copy action.
class CodeBlock extends StatelessWidget {
  const CodeBlock({
    super.key,
    required this.code,
    this.language,
    this.title,
    this.showLineNumbers = false,
    this.copyable = true,
    this.copyLabel,
    this.copiedLabel,
    this.onCopy,
  });

  final String code;
  final String? language;
  final String? title;
  final bool showLineNumbers;
  final bool copyable;
  final String? copyLabel;
  final String? copiedLabel;
  final ValueChanged<String>? onCopy;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final text = code.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
    final hasHeader =
        (title != null && title!.isNotEmpty) ||
        (language != null && language!.isNotEmpty) ||
        copyable;
    final corner = BorderRadius.circular(theme.radius.md);
    final monoStyle = theme
        .text(theme.typography.detail, c.textPrimary)
        .copyWith(
          fontFamily: theme.font.familyMono.firstOrNull,
          fontFamilyFallback: theme.font.familyMono.length > 1
              ? theme.font.familyMono.sublist(1)
              : null,
        );

    return Container(
      decoration: BoxDecoration(
        color: c.backgroundSurface,
        borderRadius: corner,
        border: Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: ClipRRect(
        borderRadius: corner,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (hasHeader)
              Container(
                padding: EdgeInsets.symmetric(
                  horizontal: theme.space.s3,
                  vertical: theme.space.s2,
                ),
                decoration: BoxDecoration(
                  color: c.tableHeaderBackground,
                  border: Border(
                    bottom: BorderSide(
                      color: c.borderDefault,
                      width: theme.border.widthThin,
                    ),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        spacing: theme.space.s2,
                        children: [
                          if (title != null && title!.isNotEmpty)
                            Flexible(
                              child: Text(
                                title!,
                                overflow: TextOverflow.ellipsis,
                                style: theme.text(
                                  theme.typography.label,
                                  c.textPrimary,
                                ),
                              ),
                            ),
                          if (language != null && language!.isNotEmpty)
                            Text(
                              language!,
                              style: theme.text(
                                theme.typography.footnote,
                                c.textSecondary,
                              ),
                            ),
                        ],
                      ),
                    ),
                    if (copyable)
                      CopyButton(
                        value: code,
                        label: copyLabel,
                        copiedLabel: copiedLabel,
                        variant: CopyButtonVariant.ghost,
                        size: CopyButtonSize.sm,
                        onCopy: onCopy,
                      ),
                  ],
                ),
              ),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: EdgeInsets.all(theme.space.s3),
              // The numbers are a text of their own beside the code, which is selected without
              // them. No line wraps, so each stays beside its own.
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: theme.space.s2,
                children: [
                  if (showLineNumbers)
                    ConstrainedBox(
                      constraints: BoxConstraints(minWidth: theme.space.s6),
                      child: Text(
                        [
                          for (final (index, _) in text.split('\n').indexed)
                            '${index + 1}',
                        ].join('\n'),
                        textAlign: TextAlign.end,
                        style: monoStyle.copyWith(color: c.textSecondary),
                      ),
                    ),
                  SelectableContent(
                    child: Text.rich(
                      _highlighted(text, language, c),
                      softWrap: false,
                      style: monoStyle,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The code with its parts in their colors.
TextSpan _highlighted(String code, String? language, ColorTokens c) {
  final spans = <TextSpan>[];
  var at = 0;
  for (final token in codeTokens(code, language)) {
    if (token.start > at) {
      spans.add(TextSpan(text: code.substring(at, token.start)));
    }
    final color = switch (token.kind) {
      CodeTokenKind.comment => c.codeBlockComment,
      CodeTokenKind.keyword => c.codeBlockKeyword,
      CodeTokenKind.number => c.codeBlockNumber,
      CodeTokenKind.string => c.codeBlockString,
    };
    spans.add(
      TextSpan(
        text: code.substring(token.start, token.end),
        style: TextStyle(color: color),
      ),
    );
    at = token.end;
  }
  if (at < code.length) spans.add(TextSpan(text: code.substring(at)));
  return TextSpan(children: spans);
}

enum CodeTokenKind { comment, keyword, number, string }

/// A part of code that is colored: where it starts and ends, and what it is.
typedef CodeToken = ({int start, int end, CodeTokenKind kind});

/// A letter beyond ASCII is one of a word, so that no name is cut at one.
final RegExp _wordChar = RegExp(r'[\w$\u0080-\uffff]');
final RegExp _digit = RegExp('[0-9]');
final RegExp _letter = RegExp('[A-Za-z]');

String _charAt(String code, int at) =>
    at >= 0 && at < code.length ? code[at] : '';

int _wordEnd(String code, int from, [String more = '']) {
  var end = from;
  while (end < code.length &&
      (_wordChar.hasMatch(code[end]) || more.contains(code[end]))) {
    end++;
  }
  return end;
}

/// Where a string that opens at [at] ends, or null for one that its line does not close.
int? _stringEnd(String code, int at, String quote, {required bool multiline}) {
  for (var here = at + quote.length; here < code.length; here++) {
    if (code[here] == r'\') {
      here++;
    } else if (code.startsWith(quote, here)) {
      return here + quote.length;
    } else if (code[here] == '\n' && !multiline) {
      return null;
    }
  }
  // Code that streams in is a string from its opening quote on.
  return multiline ? code.length : null;
}

/// The parts of [code] that are colored, in order. It reads what every language of
/// `design/languages.json` has in common, not its grammar, as every client does, which
/// `design/language-cases.json` holds them to. A [language] that is not there has none.
@visibleForTesting
List<CodeToken> codeTokens(String code, String? language) {
  final name = language?.trim().toLowerCase();
  final rules = CodeLanguage.all
      .where((rules) => rules.names.contains(name))
      .firstOrNull;
  if (rules == null) return const [];
  final keywords = rules.keywords.toSet();
  final tokens = <CodeToken>[];
  var at = 0;
  var inTag = false;
  void take(CodeTokenKind kind, int end) {
    tokens.add((start: at, end: end, kind: kind));
    at = end;
  }

  while (at < code.length) {
    final char = code[at];
    final before = at > 0 ? code[at - 1] : '\n';
    if (rules.blockComment case [final open, final close]
        when code.startsWith(open, at)) {
      final end = code.indexOf(close, at + open.length);
      take(CodeTokenKind.comment, end < 0 ? code.length : end + close.length);
      continue;
    }
    // A `#` in a word is part of it: `$#` in a shell, a fragment in an address.
    final comment = rules.lineComments
        .where((open) => code.startsWith(open, at))
        .firstOrNull;
    if (comment != null && (comment != '#' || before.trim().isEmpty)) {
      final newline = code.indexOf('\n', at);
      final end = newline < 0 ? code.length : newline;
      // A line that ends as on Windows keeps its end out of the comment.
      take(CodeTokenKind.comment, code[end - 1] == '\r' ? end - 1 : end);
      continue;
    }
    if (rules.tags) {
      if (char == '>') inTag = false;
      final from = code.startsWith('</', at) ? at + 2 : at + 1;
      if (char == '<' && _letter.hasMatch(_charAt(code, from))) {
        inTag = true;
        at = from;
        take(CodeTokenKind.keyword, _wordEnd(code, at, '-:.'));
        continue;
      }
      // What is between the tags is text, with quotes and numbers of its own.
      if (!inTag) {
        at++;
        continue;
      }
    }
    bool opens(String quote) => code.startsWith(quote, at);
    final long = rules.multilineStrings.where(opens).firstOrNull;
    final quote = long ?? rules.strings.where(opens).firstOrNull;
    if (quote != null) {
      final end = _stringEnd(code, at, quote, multiline: long != null);
      if (end == null) {
        at += quote.length;
      } else {
        take(CodeTokenKind.string, end);
      }
      continue;
    }
    if (_digit.hasMatch(char)) {
      var end = _wordEnd(code, at);
      while (_charAt(code, end) == '.' &&
          _digit.hasMatch(_charAt(code, end + 1))) {
        end = _wordEnd(code, end + 1);
      }
      take(CodeTokenKind.number, end);
      continue;
    }
    final ofWord = _wordChar.hasMatch(char);
    if (ofWord || char == '@' || char == '!') {
      final end = ofWord ? _wordEnd(code, at) : _wordEnd(code, at + 1, '-');
      final word = code.substring(at, end);
      // After a dot it is a name of something, whatever it says: `user.default`.
      if (before != '.' &&
          keywords.contains(rules.ignoreCase ? word.toLowerCase() : word)) {
        take(CodeTokenKind.keyword, end);
      } else {
        at = ofWord ? end : at + 1;
      }
      continue;
    }
    at++;
  }
  return tokens;
}
