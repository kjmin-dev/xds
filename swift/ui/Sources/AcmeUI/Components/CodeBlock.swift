import SwiftUI

/// Monospace code block with optional header, language badge, line numbers, and copy action.
public struct AcmeCodeBlock: View {
    private let code: String
    private let language: String?
    private let title: String?
    private let showLineNumbers: Bool
    private let copyable: Bool
    private let copyLabel: String?
    private let copiedLabel: String?
    private let onCopy: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme

    public init(
        code: String,
        language: String? = nil,
        title: String? = nil,
        showLineNumbers: Bool = false,
        copyable: Bool = true,
        copyLabel: String? = nil,
        copiedLabel: String? = nil,
        onCopy: ((String) -> Void)? = nil
    ) {
        self.code = code
        self.language = language
        self.title = title
        self.showLineNumbers = showLineNumbers
        self.copyable = copyable
        self.copyLabel = copyLabel
        self.copiedLabel = copiedLabel
        self.onCopy = onCopy
    }

    /// The code as one text, its parts in their colors.
    static func attributed(_ code: String, language: String?, colors c: ColorTokens) -> AttributedString {
        CodeToken.pieces(of: code, language: language).reduce(into: AttributedString()) { text, token in
            var piece = AttributedString(token.text)
            piece.foregroundColor = switch token.kind {
            case .comment: c.codeBlockComment
            case .keyword: c.codeBlockKeyword
            case .number: c.codeBlockNumber
            case .string: c.codeBlockString
            case nil: c.textPrimary
            }
            text += piece
        }
    }

    public var body: some View {
        let c = theme.colors
        let text = code.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
        let font = Font.system(size: theme.typography.detail.fontSize, design: .monospaced)
        let hasHeader = (title?.isEmpty == false) || (language?.isEmpty == false) || copyable
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: 0) {
            if hasHeader {
                HStack(spacing: theme.space.s2) {
                    if let title, !title.isEmpty {
                        AcmeText(title, variant: .label, tone: .primary)
                            .lineLimit(1)
                    }
                    if let language, !language.isEmpty {
                        AcmeText(language, variant: .footnote, tone: .secondary)
                    }
                    Spacer(minLength: theme.space.s2)
                    if copyable {
                        AcmeCopyButton(
                            value: code,
                            label: copyLabel,
                            copiedLabel: copiedLabel,
                            variant: .ghost,
                            size: .sm,
                            onCopy: onCopy
                        )
                    }
                }
                .padding(.horizontal, theme.space.s3)
                .padding(.vertical, theme.space.s2)
                .background(c.tableHeaderBackground)

                Rectangle()
                    .fill(c.borderDefault)
                    .frame(height: theme.border.widthThin)
            }

            ScrollView(.horizontal, showsIndicators: true) {
                // The numbers are a text of their own beside the code, which is selected without
                // them. No line wraps, so each stays beside its own.
                HStack(alignment: .top, spacing: theme.space.s2) {
                    if showLineNumbers {
                        let count = text.reduce(1) { $1 == "\n" ? $0 + 1 : $0 }
                        SwiftUI.Text((1...count).map(String.init).joined(separator: "\n"))
                            .multilineTextAlignment(.trailing)
                            .foregroundStyle(c.textSecondary)
                            .frame(minWidth: theme.space.s6, alignment: .trailing)
                    }
                    SwiftUI.Text(Self.attributed(text, language: language, colors: c))
                        .textSelection(.enabled)
                }
                .font(font)
                .lineSpacing(2)
                .fixedSize()
                .padding(theme.space.s3)
            }
        }
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(
            shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin)
        )
    }
}

/// A piece of code, with its kind where it is one that is colored.
struct CodeToken: Equatable {
    enum Kind: String {
        case comment, keyword, number, string
    }

    let text: String
    let kind: Kind?

    /// The code in pieces, in order. It reads what every language of `design/languages.json` has in
    /// common, not its grammar, as every client does, which `design/language-cases.json` holds them
    /// to. Code in a `language` that is not there is one piece.
    static func pieces(of code: String, language: String?) -> [CodeToken] {
        let name = language?.trimmingCharacters(in: .whitespaces).lowercased()
        guard let name, let rules = CodeLanguage.all.first(where: { $0.names.contains(name) }) else {
            return code.isEmpty ? [] : [CodeToken(text: code, kind: nil)]
        }
        var reader = CodeReader(code: code, rules: rules)
        return reader.read()
    }
}

/// Reads scalars and not characters: `\r\n` is one character, and a comment ends inside it.
private struct CodeReader {
    private let code: [Unicode.Scalar]
    private let rules: CodeLanguage
    private let keywords: Set<String>
    private var at = 0
    private var plain = 0
    private var tokens: [CodeToken] = []

    init(code: String, rules: CodeLanguage) {
        self.code = Array(code.unicodeScalars)
        self.rules = rules
        keywords = Set(rules.keywords)
    }

    private func text(_ range: Range<Int>) -> String {
        var view = String.UnicodeScalarView()
        view.append(contentsOf: code[range])
        return String(view)
    }

    private func starts(_ mark: String, at index: Int) -> Bool {
        code[min(index, code.count)...].starts(with: mark.unicodeScalars)
    }

    private func scalar(_ index: Int) -> Unicode.Scalar {
        code.indices.contains(index) ? code[index] : "\n"
    }

    /// A letter beyond ASCII is one of a word, so that no name is cut at one.
    private func isWord(_ scalar: Unicode.Scalar) -> Bool {
        !scalar.isASCII || scalar == "_" || scalar == "$" || isDigit(scalar) || isLetter(scalar)
    }

    private func isDigit(_ scalar: Unicode.Scalar) -> Bool { ("0"..."9").contains(scalar) }

    private func isLetter(_ scalar: Unicode.Scalar) -> Bool {
        ("a"..."z").contains(scalar) || ("A"..."Z").contains(scalar)
    }

    private func wordEnd(_ from: Int, more: String = "") -> Int {
        code[min(from, code.count)...]
            .firstIndex { !isWord($0) && !more.unicodeScalars.contains($0) } ?? code.count
    }

    private func find(_ mark: String, from: Int) -> Int? {
        (min(from, code.count)..<code.count).first { starts(mark, at: $0) }
    }

    /// Where a string that opens here ends, or nil for one that its line does not close.
    private func stringEnd(_ quote: String, multiline: Bool) -> Int? {
        let length = quote.unicodeScalars.count
        var here = at + length
        while here < code.count {
            if code[here] == "\\" {
                here += 1
            } else if starts(quote, at: here) {
                return here + length
            } else if code[here] == "\n", !multiline {
                return nil
            }
            here += 1
        }
        // Code that streams in is a string from its opening quote on.
        return multiline ? code.count : nil
    }

    private mutating func take(_ kind: CodeToken.Kind, to end: Int) {
        if at > plain { tokens.append(CodeToken(text: text(plain..<at), kind: nil)) }
        tokens.append(CodeToken(text: text(at..<end), kind: kind))
        at = end
        plain = end
    }

    mutating func read() -> [CodeToken] {
        var inTag = false
        while at < code.count {
            let char = code[at]
            let before = scalar(at - 1)
            if let open = rules.blockComment.first, let close = rules.blockComment.last, starts(open, at: at) {
                let end = find(close, from: at + open.unicodeScalars.count)
                take(.comment, to: end.map { $0 + close.unicodeScalars.count } ?? code.count)
                continue
            }
            // A `#` in a word is part of it: `$#` in a shell, a fragment in an address.
            if let comment = rules.lineComments.first(where: { starts($0, at: at) }),
               comment != "#" || before.properties.isWhitespace {
                let end = find("\n", from: at) ?? code.count
                // A line that ends as on Windows keeps its end out of the comment.
                take(.comment, to: code[end - 1] == "\r" ? end - 1 : end)
                continue
            }
            if rules.tags {
                if char == ">" { inTag = false }
                let from = starts("</", at: at) ? at + 2 : at + 1
                if char == "<", isLetter(scalar(from)) {
                    inTag = true
                    at = from
                    take(.keyword, to: wordEnd(at, more: "-:."))
                    continue
                }
                // What is between the tags is text, with quotes and numbers of its own.
                if !inTag {
                    at += 1
                    continue
                }
            }
            let long = rules.multilineStrings.first { starts($0, at: at) }
            if let quote = long ?? rules.strings.first(where: { starts($0, at: at) }) {
                if let end = stringEnd(quote, multiline: long != nil) {
                    take(.string, to: end)
                } else {
                    at += quote.unicodeScalars.count
                }
                continue
            }
            if isDigit(char) {
                var end = wordEnd(at)
                while scalar(end) == ".", isDigit(scalar(end + 1)) { end = wordEnd(end + 1) }
                take(.number, to: end)
                continue
            }
            if isWord(char) || char == "@" || char == "!" {
                let end = isWord(char) ? wordEnd(at) : wordEnd(at + 1, more: "-")
                let word = text(at..<end)
                // After a dot it is a name of something, whatever it says: `user.default`.
                if before != ".", keywords.contains(rules.ignoreCase ? word.lowercased() : word) {
                    take(.keyword, to: end)
                } else {
                    at = isWord(char) ? end : at + 1
                }
                continue
            }
            at += 1
        }
        if at > plain { tokens.append(CodeToken(text: text(plain..<at), kind: nil)) }
        return tokens
    }
}
