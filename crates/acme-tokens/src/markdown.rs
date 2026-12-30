//! The blocks of a message that is written in Markdown.

/// A piece of a line and how it is drawn.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct MarkdownRun {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
    pub strike: bool,
    pub code: bool,
    /// Where the text leads: an address with `http`, `https` or `mailto`, and no other.
    pub href: Option<String>,
}

/// The side of its column that a cell of a table is on.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MarkdownAlign {
    Start,
    End,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum MarkdownBlock {
    Paragraph {
        runs: Vec<MarkdownRun>,
    },
    Heading {
        level: usize,
        runs: Vec<MarkdownRun>,
    },
    Code {
        language: Option<String>,
        text: String,
    },
    Quote {
        blocks: Vec<Self>,
    },
    List {
        /// The number of the first item, in a list that is numbered.
        start: Option<usize>,
        items: Vec<Vec<Self>>,
    },
    Rule,
    Table {
        align: Vec<MarkdownAlign>,
        header: Vec<String>,
        rows: Vec<Vec<String>>,
    },
}

impl MarkdownBlock {
    /// Whether the cursor of a message that streams in goes on after the text of this block.
    pub fn holds_cursor(&self) -> bool {
        match self {
            Self::Paragraph { .. } | Self::Heading { .. } => true,
            Self::Quote { blocks } => !blocks.is_empty(),
            Self::List { items, .. } => items.last().is_some_and(|item| !item.is_empty()),
            Self::Code { .. } | Self::Rule | Self::Table { .. } => false,
        }
    }
}

/// How deep quotes, lists and marks may go in each other.
const MAX_DEPTH: usize = 8;
const MAX_ADDRESS: usize = 2048;
/// A row has every column of its table, so few characters ask for as many cells as they like.
const MAX_COLUMNS: usize = 64;

/// The white space of the web's reader, which is not quite Rust's.
const fn is_space(char: char) -> bool {
    matches!(
        char,
        '\t'..='\r'
            | ' '
            | '\u{a0}'
            | '\u{1680}'
            | '\u{2000}'..='\u{200a}'
            | '\u{2028}'
            | '\u{2029}'
            | '\u{202f}'
            | '\u{205f}'
            | '\u{3000}'
            | '\u{feff}'
    )
}

/// A letter or a digit. The web reads one unit of a text at a time, which none beyond the first
/// plane is, and an emoji beside a mark is no letter on any client.
fn is_word(char: Option<&char>) -> bool {
    char.is_some_and(|&char| char == '_' || (char <= '\u{ffff}' && char.is_alphanumeric()))
}

fn trim(text: &[char]) -> &[char] {
    let Some(start) = text.iter().position(|&char| !is_space(char)) else {
        return &[];
    };
    let end = text.iter().rposition(|&char| !is_space(char));
    &text[start..=end.unwrap_or(start)]
}

/// How many times `char` is repeated from `at`.
fn run_length(text: &[char], at: usize, char: char) -> usize {
    text[at..]
        .iter()
        .take_while(|&&other| other == char)
        .count()
}

/// Whether `text` starts with `prefix`, in whichever case it is written.
fn starts_with(text: &[char], prefix: &str) -> bool {
    let mut chars = text.iter();
    prefix.chars().all(|expected| {
        chars
            .next()
            .is_some_and(|char| char.eq_ignore_ascii_case(&expected))
    })
}

/// How long what an address may start with is, for one that a link opens.
fn scheme(text: &[char], schemes: &[&str]) -> Option<usize> {
    schemes
        .iter()
        .find(|scheme| starts_with(text, scheme))
        .map(|scheme| scheme.len())
}

const WEB: [&str; 2] = ["https://", "http://"];

const fn ends_address(char: char) -> bool {
    is_space(char) || matches!(char, '<' | '>')
}

fn is_safe_address(address: &[char]) -> bool {
    scheme(address, &WEB)
        .or_else(|| scheme(address, &["mailto:"]))
        .is_some_and(|length| {
            address.len() > length && !address.iter().any(|&char| ends_address(char))
        })
}

/// Where the code that opens with `length` backticks at `at` closes.
fn code_end(text: &[char], at: usize, length: usize) -> Option<usize> {
    let mut i = at + length;
    while i < text.len() {
        let run = run_length(text, i, '`');
        if run == length {
            return Some(i);
        }
        i += run.max(1);
    }
    None
}

/// Where what opens with `length` of `mark` before `from` closes.
fn emphasis_end(text: &[char], from: usize, mark: char, length: usize) -> Option<usize> {
    let mut i = from;
    while i < text.len() {
        let char = text[i];
        if char == '\\' {
            i += 2;
        } else if char == '`' {
            let run = run_length(text, i, '`');
            i = code_end(text, i, run).unwrap_or(i) + run;
        } else if char == mark {
            let run = run_length(text, i, mark);
            let closes = !is_space(text[i - 1]) && (mark != '_' || !is_word(text.get(i + run)));
            // Of a longer run the inner emphasis takes the first ones: `**a *b***`.
            if closes && run >= length && i + run - length > from {
                return Some(i + run - length);
            }
            i += run;
        } else {
            i += 1;
        }
    }
    None
}

struct Link<'a> {
    label: &'a [char],
    href: &'a [char],
    end: usize,
}

/// The text and the address of a link whose text opens at `at` with `[`, and where it ends.
fn link_at(text: &[char], at: usize) -> Option<Link<'_>> {
    let mut depth = 0;
    let mut close = at;
    loop {
        match text.get(close)? {
            '\\' => close += 1,
            '[' => {
                depth += 1;
                if depth > MAX_DEPTH {
                    return None;
                }
            }
            ']' => {
                depth -= 1;
                if depth == 0 {
                    break;
                }
            }
            _ => {}
        }
        close += 1;
    }
    if text.get(close + 1) != Some(&'(') {
        return None;
    }
    let spaces = |from: usize| {
        let length = text[from..].iter().take_while(|&&char| is_space(char));
        from + length.count()
    };
    let start = close + 2 + run_length(text, close + 2, ' ');
    // An address may hold brackets of its own: `…/Rust_(language)`.
    let mut open = 0;
    let mut end = start;
    while let Some(&char) = text.get(end).filter(|&&char| !is_space(char)) {
        // No address goes on for this long, and looking for its end would for each that does not
        // end.
        if open > MAX_DEPTH || end - start > MAX_ADDRESS {
            return None;
        }
        if char == '(' {
            open += 1;
        } else if char == ')' {
            if open == 0 {
                break;
            }
            open -= 1;
        }
        end += 1;
    }
    let mut after = spaces(end);
    if after > end && matches!(text.get(after), Some('"' | '\'')) {
        let quote = text[after];
        let title = text[after + 1..].iter().position(|&char| char == quote)?;
        after = spaces(after + 1 + title + 1);
    }
    if text.get(after) != Some(&')') {
        return None;
    }
    let href = match &text[start..end] {
        ['<', inner @ .., '>'] => inner,
        href => href,
    };
    Some(Link {
        label: &text[at + 1..close],
        href,
        end: after + 1,
    })
}

/// The address that a `>` closes.
fn bracketed_address(text: &[char]) -> Option<&[char]> {
    let end = text.iter().position(|&char| ends_address(char))?;
    let address = &text[..end];
    (text[end] == '>' && is_safe_address(address)).then_some(address)
}

/// An address in the text itself, which ends before the punctuation of its sentence.
fn bare_address(text: &[char]) -> Option<&[char]> {
    let length = scheme(text, &WEB)?;
    let end = text
        .iter()
        .position(|&char| ends_address(char))
        .unwrap_or(text.len());
    let last = text[length..end].iter().rposition(|char| {
        !matches!(
            char,
            '.' | ',' | ':' | ';' | '!' | '?' | '\'' | '"' | ')' | ']' | '*' | '_' | '~' | '`'
        )
    })?;
    Some(&text[..=length + last])
}

/// The marks that nothing closes from here on, which are not looked for again.
#[derive(Default)]
struct Unclosed(Vec<(char, usize)>);

impl Unclosed {
    /// What `find` finds, unless it found nothing for this mark before.
    fn find(
        &mut self,
        mark: char,
        length: usize,
        find: impl FnOnce() -> Option<usize>,
    ) -> Option<usize> {
        if self.0.contains(&(mark, length)) {
            return None;
        }
        let found = find();
        if found.is_none() {
            self.0.push((mark, length));
        }
        found
    }
}

fn push(runs: &mut Vec<MarkdownRun>, text: String, style: &MarkdownRun) {
    if !text.is_empty() {
        runs.push(MarkdownRun {
            text,
            ..style.clone()
        });
    }
}

/// The pieces of a text, drawn in `style`. What is further than [`MAX_DEPTH`] marks deep stays
/// text, so that no message can ask for more than the reader can hold.
fn read_runs(text: &[char], style: &MarkdownRun, depth: usize, runs: &mut Vec<MarkdownRun>) {
    if depth > MAX_DEPTH {
        push(runs, text.iter().collect(), style);
        return;
    }
    let mut unclosed = Unclosed::default();
    let mut plain = String::new();
    let mut at = 0;
    while let Some(&char) = text.get(at) {
        let next = text.get(at + 1);
        let before = at.checked_sub(1).map(|before| &text[before]);
        if char == '\\' && next.is_some_and(char::is_ascii_punctuation) {
            plain.extend(next);
            at += 2;
            continue;
        }
        if char == '`' {
            let length = run_length(text, at, '`');
            let Some(end) = unclosed.find('`', length, || code_end(text, at, length)) else {
                plain.extend(&text[at..at + length]);
                at += length;
                continue;
            };
            push(runs, std::mem::take(&mut plain), style);
            let code: Vec<char> = text[at + length..end]
                .iter()
                .map(|&char| if char == '\n' { ' ' } else { char })
                .collect();
            // A space on both sides is there to keep a backtick of the code from the quotes.
            let code = match &code[..] {
                [' ', inner @ .., ' '] if inner.iter().any(|&char| char != ' ') => inner,
                code => code,
            };
            let mut inner = style.clone();
            inner.code = true;
            push(runs, code.iter().collect(), &inner);
            at = end + length;
            continue;
        }
        // A picture is not loaded, which would tell its server that the message was read: its
        // text is a link to it.
        let bracket = match (char, next) {
            ('!', Some('[')) => Some(at + 1),
            ('[', _) => Some(at),
            _ => None,
        };
        if let Some(link) = bracket.and_then(|bracket| link_at(text, bracket)) {
            push(runs, std::mem::take(&mut plain), style);
            let label = if link.label.is_empty() {
                link.href
            } else {
                link.label
            };
            let mut inner = style.clone();
            if is_safe_address(link.href) {
                inner.href = Some(link.href.iter().collect());
            }
            read_runs(label, &inner, depth + 1, runs);
            at = link.end;
            continue;
        }
        // An address: between brackets of its own, or as it is in the text.
        let address = match char {
            '<' => bracketed_address(&text[at + 1..]),
            'h' | 'H' if style.href.is_none() && !is_word(before) => bare_address(&text[at..]),
            _ => None,
        };
        if let Some(address) = address {
            push(runs, std::mem::take(&mut plain), style);
            let shown = scheme(address, &["mailto:"]).filter(|_| char == '<');
            let mut inner = style.clone();
            inner.href = Some(address.iter().collect());
            push(runs, address[shown.unwrap_or(0)..].iter().collect(), &inner);
            at += address.len() + if char == '<' { 2 } else { 0 };
            continue;
        }
        if matches!(char, '*' | '_' | '~') {
            let length = run_length(text, at, char);
            let opens = text.get(at + length).is_some_and(|&char| !is_space(char))
                && (char != '_' || !is_word(before));
            let taken = match (char, length) {
                ('~', 2) => 2,
                ('~', _) => 0,
                _ => length.min(3),
            };
            let end = (opens && taken > 0)
                .then(|| unclosed.find(char, taken, || emphasis_end(text, at + taken, char, taken)))
                .flatten();
            if let Some(end) = end {
                push(runs, std::mem::take(&mut plain), style);
                let mut inner = style.clone();
                inner.strike |= char == '~';
                inner.bold |= char != '~' && taken != 1;
                inner.italic |= char != '~' && taken != 2;
                read_runs(&text[at + taken..end], &inner, depth + 1, runs);
                at = end + taken;
            } else {
                plain.extend(&text[at..at + length]);
                at += length;
            }
            continue;
        }
        plain.push(char);
        at += 1;
    }
    push(runs, plain, style);
}

fn runs_of(text: &[char]) -> Vec<MarkdownRun> {
    let mut runs = Vec::new();
    read_runs(text, &MarkdownRun::default(), 0, &mut runs);
    runs
}

fn is_blank(line: Option<&&[char]>) -> bool {
    line.is_none_or(|line| trim(line).is_empty())
}

/// The line after the spaces that a mark may have before it, which are three.
fn unindented(line: &[char]) -> Option<&[char]> {
    let spaces = run_length(line, 0, ' ');
    (spaces <= 3).then(|| &line[spaces..])
}

/// The mark that opens a block of code, how long it is, and the language after it.
fn fence(line: &[char]) -> Option<(char, usize, &[char])> {
    let line = unindented(line)?;
    let mark = *line.first().filter(|mark| matches!(mark, '`' | '~'))?;
    let length = run_length(line, 0, mark);
    let rest = &line[length..];
    if length < 3 || rest.contains(&'`') {
        return None;
    }
    let info = trim(rest);
    let end = info.iter().position(|&char| is_space(char));
    Some((mark, length, &info[..end.unwrap_or(info.len())]))
}

fn closes_fence(line: &[char], mark: char, length: usize) -> bool {
    unindented(line).is_some_and(|line| {
        let closing = run_length(line, 0, mark);
        closing >= length && trim(&line[closing..]).is_empty()
    })
}

fn heading(line: &[char]) -> Option<(usize, &[char])> {
    let line = unindented(line)?;
    let level = run_length(line, 0, '#');
    let text = &line[level..];
    ((1..=6).contains(&level) && text.first().is_none_or(|&char| char == ' '))
        .then_some((level, text))
}

/// The text of a heading, which may be closed by as many marks as one likes.
fn heading_text(text: &[char]) -> &[char] {
    let text = trim(text);
    let open = text
        .iter()
        .rposition(|&char| char != '#')
        .map_or(0, |last| last + 1);
    if open == 0 || (open < text.len() && text[open - 1] == ' ') {
        trim(&text[..open])
    } else {
        text
    }
}

fn is_rule(line: &[char]) -> bool {
    let Some(line) = unindented(line) else {
        return false;
    };
    line.first().is_some_and(|mark| {
        matches!(mark, '-' | '*' | '_')
            && line.iter().all(|char| char == mark || is_space(*char))
            && line.iter().filter(|char| *char == mark).count() >= 3
    })
}

fn quote(line: &[char]) -> Option<&[char]> {
    let line = unindented(line)?.strip_prefix(&['>'])?;
    Some(line.strip_prefix(&[' ']).unwrap_or(line))
}

struct Item<'a> {
    /// The bullet of a list without numbers.
    bullet: Option<char>,
    number: &'a [char],
    /// How much of the line comes before the text of the item.
    length: usize,
    /// Whether anything follows the mark.
    spaced: bool,
}

fn item(line: &[char]) -> Option<Item<'_>> {
    let text = unindented(line)?;
    let digits = text.iter().take_while(|char| char.is_ascii_digit()).count();
    let bullet = text
        .first()
        .copied()
        .filter(|mark| matches!(mark, '-' | '*' | '+'));
    let mark = if bullet.is_some() {
        1
    } else if (1..=9).contains(&digits) && matches!(text.get(digits), Some('.' | ')')) {
        digits + 1
    } else {
        return None;
    };
    let spaces = run_length(text, mark, ' ');
    (spaces > 0 || text.len() == mark).then(|| Item {
        bullet,
        number: &text[..digits],
        length: line.len() - text.len() + mark + spaces,
        spaced: spaces > 0,
    })
}

/// Whether the line parts the names of the columns of a table from its rows.
fn is_divider(line: &[char]) -> bool {
    let line = trim(line);
    let line = line.strip_prefix(&['|']).unwrap_or(line);
    let line = line.strip_suffix(&['|']).unwrap_or(line);
    line.split(|&char| char == '|').all(|cell| {
        let cell = trim(cell);
        let cell = cell.strip_prefix(&[':']).unwrap_or(cell);
        let cell = cell.strip_suffix(&[':']).unwrap_or(cell);
        !cell.is_empty() && cell.iter().all(|&char| char == '-')
    })
}

/// The cells of a row of a table: between the bars that are not escaped.
fn cells(line: &[char]) -> Vec<String> {
    let text = trim(line);
    let text = text.strip_prefix(&['|']).unwrap_or(text);
    let mut found = Vec::new();
    let mut cell = Vec::new();
    let mut chars = text.iter().peekable();
    while let Some(&char) = chars.next() {
        if char == '\\' && chars.next_if_eq(&&'|').is_some() {
            cell.push('|');
        } else if char == '|' {
            found.push(std::mem::take(&mut cell));
        } else {
            cell.push(char);
        }
    }
    if !trim(&cell).is_empty() || text.last() != Some(&'|') {
        found.push(cell);
    }
    // A cell is text, as everywhere in a table.
    found
        .iter()
        .map(|cell| said(&runs_of(trim(cell))))
        .collect()
}

fn read_list<'a>(
    lines: &[&'a [char]],
    at: &mut usize,
    first: &Item<'a>,
    depth: usize,
) -> MarkdownBlock {
    let mut items = Vec::new();
    while let Some(line) = lines.get(*at) {
        let Some(start) = item(line).filter(|item| item.bullet == first.bullet && !is_rule(line))
        else {
            break;
        };
        let indent = start.length + usize::from(!start.spaced);
        let mut inside = vec![&line[start.length..]];
        *at += 1;
        while let Some(next) = lines.get(*at) {
            let text = next.iter().position(|&char| !is_space(char));
            let Some(room) = text else {
                // A line between items, or in one that goes on after it.
                if is_blank(lines.get(*at + 1)) {
                    break;
                }
                inside.push(&[]);
                *at += 1;
                continue;
            };
            if room >= indent.min(2) || (room > 0 && item(&next[room..]).is_some()) {
                inside.push(&next[room.min(indent)..]);
            } else if item(next).is_some()
                || is_blank(lines.get(*at - 1))
                || fence(next).is_some()
                || heading(next).is_some()
                || quote(next).is_some()
                || is_rule(next)
            {
                break;
            } else {
                inside.push(next);
            }
            *at += 1;
        }
        items.push(read_blocks(&inside, depth + 1));
        while *at < lines.len() && is_blank(lines.get(*at)) {
            *at += 1;
        }
    }
    let number: String = first.number.iter().collect();
    MarkdownBlock::List {
        // At most nine digits, which any number of the platforms holds.
        start: number.parse().ok(),
        items,
    }
}

/// The table that starts with the names of its columns at `at`, and the line after it.
fn read_table(lines: &[&[char]], at: usize) -> Option<(MarkdownBlock, usize)> {
    let line = lines[at];
    let divider = lines.get(at + 1)?;
    if !line.contains(&'|') || !is_divider(divider) {
        return None;
    }
    let header = cells(line);
    let align: Vec<_> = cells(divider)
        .iter()
        .map(|mark| {
            if mark.ends_with(':') {
                MarkdownAlign::End
            } else {
                MarkdownAlign::Start
            }
        })
        .collect();
    if header.len() != align.len() || header.len() > MAX_COLUMNS {
        return None;
    }
    let rows: Vec<_> = lines[at + 2..]
        .iter()
        .take_while(|line| line.contains(&'|'))
        .map(|line| {
            let mut row = cells(line);
            row.resize(header.len(), String::new());
            row
        })
        .collect();
    let end = at + 2 + rows.len();
    let table = MarkdownBlock::Table {
        align,
        header,
        rows,
    };
    Some((table, end))
}

fn read_blocks(lines: &[&[char]], depth: usize) -> Vec<MarkdownBlock> {
    let mut blocks = Vec::new();
    let mut paragraph: Vec<&[char]> = Vec::new();
    let flush = |paragraph: &mut Vec<&[char]>, blocks: &mut Vec<MarkdownBlock>| {
        // A line of its own stays one: people and agents end one where they mean it.
        if !paragraph.is_empty() {
            let text = paragraph.join(&'\n');
            blocks.push(MarkdownBlock::Paragraph {
                runs: runs_of(&text),
            });
            paragraph.clear();
        }
    };
    let mut at = 0;
    while let Some(&line) = lines.get(at) {
        let text = trim(line);
        if text.is_empty() {
            flush(&mut paragraph, &mut blocks);
            at += 1;
            continue;
        }
        if let Some((mark, length, language)) = fence(line) {
            flush(&mut paragraph, &mut blocks);
            let inside = &lines[at + 1..];
            let end = inside
                .iter()
                .position(|line| closes_fence(line, mark, length))
                .unwrap_or(inside.len());
            blocks.push(MarkdownBlock::Code {
                language: (!language.is_empty()).then(|| language.iter().collect()),
                text: inside[..end].join(&'\n').iter().collect(),
            });
            at += end + 2;
            continue;
        }
        if let Some((level, text)) = heading(line) {
            flush(&mut paragraph, &mut blocks);
            blocks.push(MarkdownBlock::Heading {
                level,
                runs: runs_of(heading_text(text)),
            });
            at += 1;
            continue;
        }
        if is_rule(line) {
            flush(&mut paragraph, &mut blocks);
            blocks.push(MarkdownBlock::Rule);
            at += 1;
            continue;
        }
        if depth < MAX_DEPTH && quote(line).is_some() {
            flush(&mut paragraph, &mut blocks);
            let inside: Vec<_> = lines[at..].iter().map_while(|line| quote(line)).collect();
            at += inside.len();
            blocks.push(MarkdownBlock::Quote {
                blocks: read_blocks(&inside, depth + 1),
            });
            continue;
        }
        // Within a paragraph a number starts a list only at one, so that a year does not.
        let starts = |item: &Item| {
            paragraph.is_empty() || (item.spaced && (item.bullet.is_some() || item.number == ['1']))
        };
        if let Some(item) = item(line).filter(|item| depth < MAX_DEPTH && starts(item)) {
            flush(&mut paragraph, &mut blocks);
            blocks.push(read_list(lines, &mut at, &item, depth));
            continue;
        }
        let table = if paragraph.is_empty() {
            read_table(lines, at)
        } else {
            None
        };
        if let Some((table, end)) = table {
            blocks.push(table);
            at = end;
            continue;
        }
        paragraph.push(text);
        at += 1;
    }
    flush(&mut paragraph, &mut blocks);
    blocks
}

/// The blocks of a message written in Markdown: what agents write of `CommonMark` and of GitHub's
/// tables. HTML stays text, and so does whatever is not closed yet while the message streams in.
/// The other clients read the same, which `design/markdown-cases.json` holds them to.
pub fn markdown_blocks(content: &str) -> Vec<MarkdownBlock> {
    let content: Vec<char> = content
        .replace("\r\n", "\n")
        .replace('\r', "\n")
        .replace('\t', "    ")
        .chars()
        .collect();
    let lines: Vec<&[char]> = content.split(|&char| char == '\n').collect();
    read_blocks(&lines, 0)
}

fn said(runs: &[MarkdownRun]) -> String {
    runs.iter().map(|run| run.text.as_str()).collect()
}

/// What a message in Markdown says, without its marks: for a screen reader, or to copy.
pub fn markdown_text(blocks: &[MarkdownBlock]) -> String {
    let mut lines = Vec::new();
    for block in blocks {
        match block {
            MarkdownBlock::Paragraph { runs } | MarkdownBlock::Heading { runs, .. } => {
                lines.push(said(runs));
            }
            MarkdownBlock::Code { text, .. } => lines.push(text.clone()),
            MarkdownBlock::Quote { blocks } => lines.push(markdown_text(blocks)),
            MarkdownBlock::List { items, .. } => {
                lines.extend(items.iter().map(|item| markdown_text(item)));
            }
            MarkdownBlock::Table { header, rows, .. } => {
                lines.push(header.join(" "));
                lines.extend(rows.iter().map(|row| row.join(" ")));
            }
            // A rule says nothing.
            MarkdownBlock::Rule => {}
        }
    }
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use std::time::{Duration, Instant};

    use super::*;

    fn runs(text: &str) -> Vec<MarkdownRun> {
        match markdown_blocks(text).into_iter().next() {
            Some(MarkdownBlock::Paragraph { runs }) => runs,
            other => panic!("{text} is a paragraph, not {other:?}"),
        }
    }

    #[test]
    fn no_address_runs_a_script_whatever_it_is_written_as() {
        for text in [
            "[a](javascript:alert(1))",
            "[a](JavaScript:alert)",
            "[a](\tjavascript:alert)",
            "[a](data:text/html,x)",
            "[a](file:///etc/passwd)",
            "[a](//evil.example)",
            "[a](/admin)",
            "<javascript:alert(1)>",
            "![a](data:image/png;base64,x)",
        ] {
            assert!(runs(text).iter().all(|run| run.href.is_none()), "{text}");
        }
    }

    fn depth(blocks: &[MarkdownBlock]) -> usize {
        let inside = |block: &MarkdownBlock| match block {
            MarkdownBlock::Quote { blocks } => 1 + depth(blocks),
            MarkdownBlock::List { items, .. } => {
                1 + items.iter().map(|item| depth(item)).max().unwrap_or(0)
            }
            _ => 0,
        };
        blocks.iter().map(inside).max().unwrap_or(0)
    }

    #[test]
    fn what_no_person_writes_is_read_in_no_time_and_no_deeper_than_it_can_be_drawn() {
        let started = Instant::now();
        for piece in [
            "*a ", "`a ``b ", "[", ">", "**__", "- ", "|-", "# ", "[a](", "~~a ", "1. ",
        ] {
            let blocks = markdown_blocks(&piece.repeat(20_000));
            assert!(depth(&blocks) <= 8, "{piece}");
        }
        let many = |piece: &str| piece.repeat(20_000);
        for text in [
            format!("```{}`", many("a")),
            format!("```{}`", many(" ")),
            format!("{}a`", many("~")),
            format!("` {}`", many("a")),
            format!("|\n-{}x", many(" ")),
            format!("{}\n{}\n{}", many("|a"), many("|-"), many("|\n")),
        ] {
            assert_ne!(markdown_blocks(&text), []);
        }
        assert!(started.elapsed() < Duration::from_secs(3));
    }

    #[test]
    fn a_letter_of_any_length_is_read_whole() {
        for text in [
            "*안녕*!",
            "_é_",
            "`🙂`",
            "[🙂](https://x.co/안)",
            "🙂**",
            "\\🙂",
        ] {
            let said = markdown_text(&markdown_blocks(text));
            assert!(!said.contains('\u{fffd}') && !said.is_empty(), "{text}");
        }
        assert_eq!(runs("🙂_a_")[1].text, "a");
    }
}
