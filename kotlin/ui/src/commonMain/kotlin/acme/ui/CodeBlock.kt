package acme.ui

import acme.tokens.Border
import acme.tokens.CodeLanguage
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign

/**
 * Code in a monospace font, in the colors of its parts where [language] is one that
 * `design/languages.json` has. The code can be selected.
 */
@Composable
fun CodeBlock(
    code: String,
    language: String? = null,
    title: String? = null,
    showLineNumbers: Boolean = false,
    copyable: Boolean = true,
    copyLabel: String = LocalLabels.current.copy,
    copiedLabel: String = LocalLabels.current.copied,
    onCopy: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.md)
    val text = code.replace("\r\n", "\n").replace('\r', '\n')
    val highlighted = remember(text, language, colors) {
        AnnotatedString(
            text,
            codeTokens(text, language).map { token ->
                val color = when (token.kind) {
                    CodeTokenKind.Comment -> colors.codeBlockComment
                    CodeTokenKind.Keyword -> colors.codeBlockKeyword
                    CodeTokenKind.Number -> colors.codeBlockNumber
                    CodeTokenKind.String -> colors.codeBlockString
                }
                AnnotatedString.Range(SpanStyle(color), token.start, token.end)
            },
        )
    }
    val showHeader = title != null || language != null || copyable

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.kbdBackground)
            .border(Border.widthThin, colors.borderDefault, shape),
    ) {
        if (showHeader) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(colors.backgroundSurface)
                    .padding(horizontal = Space.s3, vertical = Space.s2),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                ) {
                    if (title != null) {
                        BasicText(
                            text = title,
                            style = Typography.label.copy(color = colors.textPrimary),
                        )
                    }
                    if (language != null) {
                        BasicText(
                            text = language.uppercase(),
                            style = Typography.footnote.copy(
                                color = colors.textSecondary,
                                fontFamily = FontFamily.Monospace,
                            ),
                        )
                    }
                }
                if (copyable) {
                    CopyButton(
                        value = code,
                        label = copyLabel,
                        copiedLabel = copiedLabel,
                        variant = CopyButtonVariant.Ghost,
                        size = CopyButtonSize.Sm,
                        onCopy = onCopy,
                    )
                }
            }
        }
        // The numbers are a text of their own beside the code, which is selected without them. No
        // line wraps, so each stays beside its own.
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(Space.s3),
            horizontalArrangement = Arrangement.spacedBy(Space.s3),
        ) {
            val style = Typography.detail.copy(color = colors.textPrimary, fontFamily = FontFamily.Monospace)
            if (showLineNumbers) {
                BasicText(
                    text = (1..text.count { it == '\n' } + 1).joinToString("\n"),
                    modifier = Modifier.widthIn(min = Space.s6),
                    style = style.copy(color = colors.textSecondary, textAlign = TextAlign.End),
                )
            }
            SelectionContainer {
                BasicText(text = highlighted, style = style)
            }
        }
    }
}

internal enum class CodeTokenKind { Comment, Keyword, Number, String }

/** A part of the code that is colored: where it starts and ends, and what it is. */
internal class CodeToken(val start: Int, val end: Int, val kind: CodeTokenKind)

/** A letter beyond ASCII is one of a word, so that no name is cut at one. */
private fun Char.isOfWord() =
    this in 'a'..'z' || this in 'A'..'Z' || this in '0'..'9' || this == '_' || this == '$' || code > 0x7f

private fun String.wordEnd(from: Int, more: String = ""): Int {
    var end = from
    while (end < length && (this[end].isOfWord() || this[end] in more)) end++
    return end
}

/** Where a string that opens at [at] ends, or null for one that its line does not close. */
private fun String.stringEnd(at: Int, quote: String, multiline: Boolean): Int? {
    var here = at + quote.length
    while (here < length) {
        when {
            this[here] == '\\' -> here++
            startsWith(quote, here) -> return here + quote.length
            this[here] == '\n' && !multiline -> return null
        }
        here++
    }
    // Code that streams in is a string from its opening quote on.
    return if (multiline) length else null
}

/**
 * The parts of [code] that are colored, in order. It reads what every language of
 * `design/languages.json` has in common, not its grammar, as every client does, which
 * `design/language-cases.json` holds them to. A [language] that is not there has none.
 */
internal fun codeTokens(code: String, language: String?): List<CodeToken> {
    val name = language?.trim()?.lowercase() ?: return emptyList()
    val rules = CodeLanguage.all.firstOrNull { name in it.names } ?: return emptyList()
    val keywords = rules.keywords.toSet()
    val tokens = mutableListOf<CodeToken>()
    var at = 0
    var inTag = false
    fun take(kind: CodeTokenKind, end: Int) {
        tokens += CodeToken(at, end, kind)
        at = end
    }
    while (at < code.length) {
        val char = code[at]
        val before = if (at > 0) code[at - 1] else '\n'
        val open = rules.blockComment.firstOrNull()
        if (open != null && code.startsWith(open, at)) {
            val close = code.indexOf(rules.blockComment[1], at + open.length)
            take(CodeTokenKind.Comment, if (close < 0) code.length else close + rules.blockComment[1].length)
            continue
        }
        // A `#` in a word is part of it: `$#` in a shell, a fragment in an address.
        val comment = rules.lineComments.firstOrNull { code.startsWith(it, at) }
        if (comment != null && (comment != "#" || before.isWhitespace())) {
            val end = code.indexOf('\n', at).let { if (it < 0) code.length else it }
            // A line that ends as on Windows keeps its end out of the comment.
            take(CodeTokenKind.Comment, if (code[end - 1] == '\r') end - 1 else end)
            continue
        }
        if (rules.tags) {
            if (char == '>') inTag = false
            val from = if (code.startsWith("</", at)) at + 2 else at + 1
            val first = code.getOrNull(from)
            if (char == '<' && first != null && (first in 'a'..'z' || first in 'A'..'Z')) {
                inTag = true
                at = from
                take(CodeTokenKind.Keyword, code.wordEnd(at, "-:."))
                continue
            }
            // What is between the tags is text, with quotes and numbers of its own.
            if (!inTag) {
                at++
                continue
            }
        }
        val long = rules.multilineStrings.firstOrNull { code.startsWith(it, at) }
        val quote = long ?: rules.strings.firstOrNull { code.startsWith(it, at) }
        if (quote != null) {
            val end = code.stringEnd(at, quote, multiline = long != null)
            if (end == null) at += quote.length else take(CodeTokenKind.String, end)
            continue
        }
        if (char in '0'..'9') {
            var end = code.wordEnd(at)
            while (code.getOrNull(end) == '.' && code.getOrNull(end + 1) in '0'..'9') end = code.wordEnd(end + 1)
            take(CodeTokenKind.Number, end)
            continue
        }
        if (char.isOfWord() || char == '@' || char == '!') {
            val end = if (char.isOfWord()) code.wordEnd(at) else code.wordEnd(at + 1, "-")
            val word = code.substring(at, end)
            // After a dot it is a name of something, whatever it says: `user.default`.
            if (before != '.' && (if (rules.ignoreCase) word.lowercase() else word) in keywords) {
                take(CodeTokenKind.Keyword, end)
            } else {
                at = if (char.isOfWord()) end else at + 1
            }
            continue
        }
        at++
    }
    return tokens
}
