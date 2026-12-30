//! The parts of code that a `CodeBlock` colors.

use std::ops::Range;

use crate::{CODE_LANGUAGES, CodeLanguage};

/// What a colored part of code is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum CodeTokenKind {
    Comment,
    Keyword,
    Number,
    String,
}

/// A letter beyond ASCII is one of a word, so that no name is cut at one.
const fn is_word(char: char) -> bool {
    char.is_ascii_alphanumeric() || char == '_' || char == '$' || !char.is_ascii()
}

fn word_end(code: &str, from: usize, more: &str) -> usize {
    code[from..]
        .find(|char| !is_word(char) && !more.contains(char))
        .map_or(code.len(), |length| from + length)
}

/// Where a string that opens at `at` ends, or `None` for one that its line does not close.
fn string_end(code: &str, at: usize, quote: &str, multiline: bool) -> Option<usize> {
    let from = at + quote.len();
    let mut chars = code[from..].char_indices();
    while let Some((offset, char)) = chars.next() {
        let here = from + offset;
        if char == '\\' {
            chars.next();
        } else if code[here..].starts_with(quote) {
            return Some(here + quote.len());
        } else if char == '\n' && !multiline {
            return None;
        }
    }
    // Code that streams in is a string from its opening quote on.
    multiline.then_some(code.len())
}

fn opens<'a>(marks: &[&'a str], rest: &str) -> Option<&'a str> {
    marks.iter().copied().find(|mark| rest.starts_with(mark))
}

fn number_end(code: &str, at: usize) -> usize {
    let digit = |at: usize| code[at..].starts_with(|char: char| char.is_ascii_digit());
    let mut end = word_end(code, at, "");
    while code[end..].starts_with('.') && digit(end + 1) {
        end = word_end(code, end + 1, "");
    }
    end
}

fn read(code: &str, rules: &CodeLanguage) -> Vec<(Range<usize>, CodeTokenKind)> {
    let mut tokens = Vec::new();
    let mut at = 0;
    let mut in_tag = false;
    let mut before = '\n';
    while let Some(char) = code[at..].chars().next() {
        let rest = &code[at..];
        // On their own, since the crate's Rust has no `let` in the middle of a condition.
        let block = match rules.block_comment {
            &[open, close] if rest.starts_with(open) => Some((open, close)),
            _ => None,
        };
        // A `#` in a word is part of it: `$#` in a shell, a fragment in an address.
        let line_comment =
            opens(rules.line_comments, rest).filter(|open| *open != "#" || before.is_whitespace());
        let tag = rest
            .strip_prefix("</")
            .or_else(|| rest.strip_prefix('<'))
            .filter(|name| rules.tags && name.starts_with(|char: char| char.is_ascii_alphabetic()));
        // Where the part that starts here ends, and its kind where it is colored.
        let (end, kind) = if let Some((open, close)) = block {
            let end = rest[open.len()..]
                .find(close)
                .map_or(code.len(), |length| at + open.len() + length + close.len());
            (end, Some(CodeTokenKind::Comment))
        } else if line_comment.is_some() {
            let line = rest.split('\n').next().unwrap_or(rest);
            // A line that ends as on Windows keeps its end out of the comment.
            let line = line.strip_suffix('\r').unwrap_or(line);
            (at + line.len(), Some(CodeTokenKind::Comment))
        } else if let Some(name) = tag {
            in_tag = true;
            let from = code.len() - name.len();
            let end = word_end(code, from, "-:.");
            tokens.push((from..end, CodeTokenKind::Keyword));
            (end, None)
        } else if rules.tags && (!in_tag || char == '>') {
            // What is between the tags is text, with quotes and numbers of its own.
            in_tag = false;
            (at + char.len_utf8(), None)
        } else if let Some(quote) = opens(rules.multiline_strings, rest) {
            let end = string_end(code, at, quote, true).unwrap_or(code.len());
            (end, Some(CodeTokenKind::String))
        } else if let Some(quote) = opens(rules.strings, rest) {
            match string_end(code, at, quote, false) {
                Some(end) => (end, Some(CodeTokenKind::String)),
                None => (at + quote.len(), None),
            }
        } else if char.is_ascii_digit() {
            (number_end(code, at), Some(CodeTokenKind::Number))
        } else if is_word(char) || char == '@' || char == '!' {
            let end = if is_word(char) {
                word_end(code, at, "")
            } else {
                word_end(code, at + 1, "-")
            };
            let word = &code[at..end];
            let known = rules.keywords.iter().any(|keyword| {
                *keyword == word || (rules.ignore_case && keyword.eq_ignore_ascii_case(word))
            });
            // After a dot it is a name of something, whatever it says: `user.default`.
            if before != '.' && known {
                (end, Some(CodeTokenKind::Keyword))
            } else if is_word(char) {
                (end, None)
            } else {
                (at + 1, None)
            }
        } else {
            (at + char.len_utf8(), None)
        };
        if let Some(kind) = kind {
            tokens.push((at..end, kind));
        }
        before = code[at..end].chars().next_back().unwrap_or(before);
        at = end;
    }
    tokens
}

/// The colored parts of `code`, in order, as ranges of its bytes. It reads what every language of
/// `design/languages.json` has in common, not its grammar, as every client does, which
/// `design/language-cases.json` holds them to. A `language` that is not there has none.
pub fn code_tokens(code: &str, language: &str) -> Vec<(Range<usize>, CodeTokenKind)> {
    let name = language.trim().to_lowercase();
    CODE_LANGUAGES
        .iter()
        .find(|rules| rules.names.contains(&name.as_str()))
        .map_or_else(Vec::new, |rules| read(code, rules))
}
