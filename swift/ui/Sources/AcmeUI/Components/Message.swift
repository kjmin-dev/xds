import SwiftUI
import UIKit

public enum AcmeMessageRole: String, Sendable, Hashable, CaseIterable {
    case user
    case assistant
    case system
}

public enum AcmeMessageFeedback: String, Sendable, Hashable, CaseIterable {
    case up
    case down
}

/// Renders a single conversation message with role-specific styling, streaming indicator, branch navigation, and actions.
public struct AcmeMessage<Content: View>: View {
    private let role: AcmeMessageRole
    private let text: String
    private let markdown: Bool
    private let author: String?
    private let timestamp: String?
    private let streaming: Bool
    private let branchIndex: Int?
    private let branchCount: Int?
    private let feedback: AcmeMessageFeedback?
    private let onBranchChange: ((Int) -> Void)?
    private let onLinkPress: ((String) -> Void)?
    private let onCopy: (() -> Void)?
    private let onRegenerate: (() -> Void)?
    private let onFeedback: ((AcmeMessageFeedback) -> Void)?
    private let extraContent: () -> Content
    private let hasExtraContent: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.acmeFeedArrival) private var arrival
    @State private var reader = MarkdownReader()

    /// - Parameters:
    ///   - markdown: Draws the content as Markdown: headings, lists, quotes, code, tables, links and
    ///     emphasis. HTML in it stays text, a picture is a link to it, and only `http`, `https` and
    ///     `mailto` addresses open.
    ///   - onLinkPress: Opens a link of a message in Markdown. Without it `openURL` of the
    ///     environment does.
    public init(
        role: AcmeMessageRole,
        content text: String,
        markdown: Bool = false,
        author: String? = nil,
        timestamp: String? = nil,
        streaming: Bool = false,
        branchIndex: Int? = nil,
        branchCount: Int? = nil,
        feedback: AcmeMessageFeedback? = nil,
        onBranchChange: ((Int) -> Void)? = nil,
        onLinkPress: ((String) -> Void)? = nil,
        onCopy: (() -> Void)? = nil,
        onRegenerate: (() -> Void)? = nil,
        onFeedback: ((AcmeMessageFeedback) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.role = role
        self.text = text
        self.markdown = markdown
        self.author = author
        self.timestamp = timestamp
        self.streaming = streaming
        self.branchIndex = branchIndex
        self.branchCount = branchCount
        self.feedback = feedback
        self.onBranchChange = onBranchChange
        self.onLinkPress = onLinkPress
        self.onCopy = onCopy
        self.onRegenerate = onRegenerate
        self.onFeedback = onFeedback
        self.extraContent = content
        self.hasExtraContent = true
    }

    private func announce() {
        UIAccessibility.post(notification: .announcement, argument: announcement)
    }

    /// What a screen reader is told of a message that is new.
    var announcement: String {
        "\(author ?? defaultAuthor): \(markdown ? markdownText(reader.blocks(of: text)) : text)"
    }

    private var defaultAuthor: String {
        switch role {
        case .user: return labels.user
        case .assistant: return labels.assistant
        case .system: return labels.system
        }
    }

    private func bubbleBackground(colors c: ColorTokens) -> Color {
        switch role {
        case .user: return c.messageUserBg
        case .assistant: return c.messageAssistantBg
        case .system: return c.backgroundBase
        }
    }

    private func bubbleTextColor(colors c: ColorTokens) -> Color {
        switch role {
        case .user: return c.messageUserText
        case .assistant: return c.messageAssistantText
        case .system: return c.textSecondary
        }
    }

    @ViewBuilder
    private var branches: some View {
        if let idx = branchIndex, let count = branchCount, count > 1, let onBranchChange {
            AcmeIconButton(
                icon: .chevronLeft,
                label: labels.previousBranch,
                variant: .ghost,
                size: .sm,
                disabled: idx <= 0
            ) {
                onBranchChange(max(0, idx - 1))
            }
            AcmeText("\(idx + 1) / \(count)", variant: .footnote, tone: .secondary)
                .fixedSize()
                .accessibilityLabel(labels.formatStepProgress(idx + 1, of: count))
            AcmeIconButton(
                icon: .chevronRight,
                label: labels.nextBranch,
                variant: .ghost,
                size: .sm,
                disabled: idx >= count - 1
            ) {
                onBranchChange(min(count - 1, idx + 1))
            }
        }
    }

    @ViewBuilder
    private var actions: some View {
        if let onCopy {
            AcmeIconButton(
                icon: .copy,
                label: labels.copy,
                variant: .ghost,
                size: .sm,
                action: onCopy
            )
        }

        if let onRegenerate {
            AcmeIconButton(
                icon: .rotateCcw,
                label: labels.regenerate,
                variant: .ghost,
                size: .sm,
                action: onRegenerate
            )
        }

        if let onFeedback {
            AcmeIconButton(
                icon: .thumbsUp,
                label: labels.helpful,
                variant: .ghost,
                size: .sm,
                selected: feedback == .up
            ) {
                onFeedback(.up)
            }
            AcmeIconButton(
                icon: .thumbsDown,
                label: labels.notHelpful,
                variant: .ghost,
                size: .sm,
                selected: feedback == .down
            ) {
                onFeedback(.down)
            }
        }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let displayAuthor = author ?? defaultAuthor
        let showBranches = (branchCount ?? 0) > 1 && branchIndex != nil && onBranchChange != nil
        let showActions = showBranches || onCopy != nil || onRegenerate != nil || onFeedback != nil

        VStack(alignment: .leading, spacing: theme.space.s2) {
            HStack(spacing: theme.space.s2) {
                AcmeText.styled(displayAuthor, variant: .label, tone: .inherit, color: bubbleTextColor(colors: c))
                    .accessibilityAddTraits(.isHeader)
                if let timestamp, !timestamp.isEmpty {
                    AcmeText(timestamp, variant: .footnote, tone: .secondary)
                }
                Spacer(minLength: 0)
            }

            if markdown {
                MarkdownMessage(
                    blocks: reader.blocks(of: text),
                    color: bubbleTextColor(colors: c),
                    streaming: streaming,
                    onLinkPress: onLinkPress
                )
            } else if streaming {
                StreamingText(
                    text: AttributedString(text), token: theme.typography.body, color: bubbleTextColor(colors: c)
                )
                    // Starts the cursor again: a repeating animation does not stop by itself.
                    .id(theme.reducedMotion)
            } else {
                AcmeText.styled(text, variant: .body, tone: .inherit, color: bubbleTextColor(colors: c))
                    .textSelection(.enabled)
            }

            if hasExtraContent {
                extraContent()
            }

            if showActions {
                // In a narrow feed the branches have a row of their own.
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: theme.space.s1_5) {
                        branches
                        actions
                    }
                    VStack(alignment: .leading, spacing: theme.space.s1) {
                        HStack(spacing: theme.space.s1_5) { branches }
                        HStack(spacing: theme.space.s1_5) { actions }
                    }
                }
                .padding(.top, theme.space.s1)
            }
        }
        .padding(theme.space.s3)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(bubbleBackground(colors: c))
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(displayAuthor)
        .accessibilityAddTraits(streaming ? .updatesFrequently : [])
        // Once it is whole: a screen reader would start over at each word that arrives.
        .onAppear {
            if !streaming, arrival?.isNew() == true { announce() }
        }
        .onChange(of: streaming) { _, streams in
            if !streams, arrival != nil { announce() }
        }
    }
}

public extension AcmeMessage where Content == EmptyView {
    init(
        role: AcmeMessageRole,
        content text: String,
        markdown: Bool = false,
        author: String? = nil,
        timestamp: String? = nil,
        streaming: Bool = false,
        branchIndex: Int? = nil,
        branchCount: Int? = nil,
        feedback: AcmeMessageFeedback? = nil,
        onBranchChange: ((Int) -> Void)? = nil,
        onLinkPress: ((String) -> Void)? = nil,
        onCopy: (() -> Void)? = nil,
        onRegenerate: (() -> Void)? = nil,
        onFeedback: ((AcmeMessageFeedback) -> Void)? = nil
    ) {
        self.role = role
        self.text = text
        self.markdown = markdown
        self.author = author
        self.timestamp = timestamp
        self.streaming = streaming
        self.branchIndex = branchIndex
        self.branchCount = branchCount
        self.feedback = feedback
        self.onBranchChange = onBranchChange
        self.onLinkPress = onLinkPress
        self.onCopy = onCopy
        self.onRegenerate = onRegenerate
        self.onFeedback = onFeedback
        self.extraContent = { EmptyView() }
        self.hasExtraContent = false
    }
}

/// Text that is still arriving, with a cursor after its last letter that fades out and back.
private struct StreamingText: View {
    let text: AttributedString
    let token: TypographyToken
    let color: Color

    @State private var faded = false
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        // Two texts of the same letters break into the same lines, so the cursor of the second,
        // the only one that fades, is where the first leaves room for it.
        ZStack(alignment: .topLeading) {
            line(text, cursor: .clear)
                .foregroundStyle(color)
                .accessibilityLabel(String(text.characters))
                // A cursor on a line of its own says nothing.
                .accessibilityHidden(text.characters.isEmpty)
            line(unseen, cursor: color)
                .opacity(faded ? 0 : 1)
                .accessibilityHidden(true)
                // The links are under it.
                .allowsHitTesting(false)
        }
        .onAppear {
            guard !theme.reducedMotion else { return }
            withAnimation(
                .easeInOut(duration: theme.motion.durationPulse / 2).repeatForever(autoreverses: true)
            ) {
                faded = true
            }
        }
    }

    /// The same letters without anything of them to see, or to press.
    private var unseen: AttributedString {
        var unseen = text
        unseen.foregroundColor = Color.clear
        unseen.link = nil
        unseen.underlineStyle = Optional<SwiftUI.Text.LineStyle>.none
        unseen.strikethroughStyle = Optional<SwiftUI.Text.LineStyle>.none
        return unseen
    }

    private func line(_ text: AttributedString, cursor color: Color) -> some View {
        // The joiner keeps the cursor on the line of the last letter.
        var cursor = AttributedString("\u{2060}\u{258D}")
        cursor.foregroundColor = color
        return SwiftUI.Text(text + cursor).modifier(MessageType(token: token))
    }
}

/// A role of the type for a text that has pieces, which `AcmeText` does not take.
private struct MessageType: ViewModifier {
    let token: TypographyToken

    @Environment(\.acmeTheme) private var theme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight

    func body(content: Content) -> some View {
        content
            .font(
                theme.resolvedFont(
                    token,
                    dynamicTypeSize: dynamicTypeSize,
                    boldText: legibilityWeight == .bold
                )
            )
            .tracking(token.letterSpacing)
            .lineSpacing(theme.lineSpacing(for: token, dynamicTypeSize: dynamicTypeSize))
    }
}

// MARK: - Markdown

/// What was read of a message last, so that drawing it again does not read it again.
@MainActor
private final class MarkdownReader {
    private var last: (text: String, blocks: [MarkdownBlock])?

    func blocks(of text: String) -> [MarkdownBlock] {
        if let last, last.text == text { return last.blocks }
        let blocks = markdownBlocks(text)
        last = (text, blocks)
        return blocks
    }
}

/// The blocks of a message in Markdown.
struct MarkdownMessage: View {
    let blocks: [MarkdownBlock]
    let color: Color
    let streaming: Bool
    let onLinkPress: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.openURL) private var openURL

    var body: some View {
        MarkdownBlocks(blocks: blocks, color: color, streaming: streaming, spacing: theme.space.s3)
            .environment(\.openURL, onLinkPress.map { press in
                OpenURLAction { url in
                    // The app is given the address as it is written, which a URL may escape.
                    press(blocks.lazy.flatMap(\.addresses).first { URL(string: $0) == url } ?? url.absoluteString)
                    return .handled
                }
            } ?? openURL)
    }
}

/// Blocks one under another, with the cursor at the end of the last while more is coming.
private struct MarkdownBlocks: View {
    let blocks: [MarkdownBlock]
    let color: Color
    let streaming: Bool
    let spacing: CGFloat

    @Environment(\.acmeTheme) private var theme

    var body: some View {
        let holds = blocks.last?.holdsCursor == true
        VStack(alignment: .leading, spacing: spacing) {
            ForEach(blocks.indices, id: \.self) { index in
                MarkdownPart(
                    block: blocks[index],
                    color: color,
                    streaming: streaming && holds && index == blocks.count - 1
                )
                .equatable()
            }
            if streaming, !holds {
                MarkdownLine(runs: [], token: theme.typography.body, color: color, streaming: true)
            }
        }
    }
}

/// One block. It is drawn again only when it changed, and not with each word of the last one.
private struct MarkdownPart: View, Equatable {
    let block: MarkdownBlock
    let color: Color
    let streaming: Bool

    @Environment(\.acmeTheme) private var theme

    nonisolated static func == (one: Self, other: Self) -> Bool {
        one.block == other.block && one.color == other.color && one.streaming == other.streaming
    }

    var body: some View {
        let c = theme.colors
        switch block {
        case let .paragraph(runs):
            line(runs, theme.typography.body)
        case let .heading(level, runs):
            line(runs, level == 1 ? theme.typography.heading : theme.typography.bodyStrong)
                .accessibilityAddTraits(.isHeader)
        case let .code(language, text):
            AcmeCodeBlock(code: text, language: language)
        case let .quote(blocks):
            MarkdownBlocks(blocks: blocks, color: color, streaming: streaming, spacing: theme.space.s2)
                .padding(.leading, theme.border.widthThick + theme.space.s3)
                .overlay(alignment: .leading) {
                    Rectangle().fill(c.borderStrong).frame(width: theme.border.widthThick)
                }
        case let .list(start, items):
            VStack(alignment: .leading, spacing: theme.space.s1) {
                ForEach(items.indices, id: \.self) { index in
                    HStack(alignment: .top, spacing: 0) {
                        mark(start: start, index: index, last: items.count - 1)
                        MarkdownBlocks(
                            blocks: items[index],
                            color: color,
                            streaming: streaming && index == items.count - 1,
                            spacing: theme.space.s1
                        )
                    }
                }
            }
        case .rule:
            Rectangle().fill(c.borderStrong).frame(height: theme.border.widthThin)
        case let .table(ends, header, rows):
            AcmeTable(
                label: header.joined(separator: ", "),
                columns: header.indices.map {
                    TableColumn(key: String($0), title: header[$0], numeric: ends[$0])
                },
                rows: rows.indices.map { row in
                    TableRow(
                        id: String(row),
                        cells: Dictionary(uniqueKeysWithValues: rows[row].indices.map { (String($0), rows[row][$0]) })
                    )
                }
            )
        }
    }

    private func line(_ runs: [MarkdownRun], _ token: TypographyToken) -> some View {
        MarkdownLine(runs: runs, token: token, color: color, streaming: streaming)
    }

    /// What stands before an item. The numbers take the room of the last, so that the items start
    /// on one line.
    private func mark(start: Int?, index: Int, last: Int) -> some View {
        func text(_ shown: String) -> some View {
            AcmeText.styled(shown, variant: .body, tone: .inherit, color: color).monospacedDigit().fixedSize()
        }
        return text(start.map { "\($0 + last)." } ?? "•")
            .hidden()
            .overlay(alignment: .trailing) {
                // A number says where the item is; a dot says nothing.
                text(start.map { "\($0 + index)." } ?? "•").accessibilityHidden(start == nil)
            }
            .padding(.trailing, theme.space.s2)
            .frame(minWidth: theme.space.s6, alignment: .trailing)
    }
}

/// A paragraph or a heading: one text, which wraps and is selected as one.
struct MarkdownLine: View {
    let runs: [MarkdownRun]
    let token: TypographyToken
    let color: Color
    let streaming: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight

    var body: some View {
        if streaming {
            StreamingText(text: text, token: token, color: color)
                // As in a plain message.
                .id(theme.reducedMotion)
        } else {
            SwiftUI.Text(text)
                .modifier(MessageType(token: token))
                .textSelection(.enabled)
        }
    }

    private var text: AttributedString {
        runs.reduce(into: AttributedString()) { line, run in
            var piece = AttributedString(run.text)
            piece.foregroundColor = color
            if run.bold || run.italic || run.code { piece.font = font(of: run) }
            if run.strike { piece.strikethroughStyle = SwiftUI.Text.LineStyle.single }
            if let address = run.href.flatMap({ URL(string: $0) }) {
                piece.link = address
                piece.foregroundColor = theme.colors.linkText
                piece.underlineStyle = SwiftUI.Text.LineStyle.single
            }
            line += piece
        }
    }

    private func font(of run: MarkdownRun) -> Font {
        let type = theme.typography
        // Code is as much smaller than its line as it is than a text where it is on its own.
        let role = TypographyToken(
            fontSize: token.fontSize * (run.code ? type.detail.fontSize / type.body.fontSize : 1),
            weight: run.bold ? type.bodyStrong.weight : token.weight,
            lineHeight: token.lineHeight,
            letterSpacing: token.letterSpacing,
            textStyle: token.textStyle
        )
        let boldText = legibilityWeight == .bold
        let font = run.code
            ? Font.system(
                size: theme.resolvedUIFont(role, dynamicTypeSize: dynamicTypeSize).pointSize,
                weight: boldText ? .bold : role.weight,
                design: .monospaced
            )
            : theme.resolvedFont(role, dynamicTypeSize: dynamicTypeSize, boldText: boldText)
        return run.italic ? font.italic() : font
    }
}

/// A piece of a line and how it is drawn.
struct MarkdownRun: Sendable, Equatable {
    var text = ""
    var bold = false
    var italic = false
    var strike = false
    var code = false
    /// Where the text leads: an address with `http`, `https` or `mailto`, and no other.
    var href: String?
}

enum MarkdownBlock: Sendable, Equatable {
    case paragraph([MarkdownRun])
    case heading(level: Int, [MarkdownRun])
    case code(language: String?, String)
    case quote([MarkdownBlock])
    /// `start` is the number of the first item, in a list that is numbered.
    case list(start: Int?, items: [[MarkdownBlock]])
    case rule
    /// `ends` says of each column whether its cells are at the end of it.
    case table(ends: [Bool], header: [String], rows: [[String]])

    /// Whether the cursor of a message that streams in goes on after the text of this block.
    var holdsCursor: Bool {
        switch self {
        case .paragraph, .heading: true
        case let .quote(blocks): !blocks.isEmpty
        case let .list(_, items): items.last?.isEmpty == false
        case .code, .rule, .table: false
        }
    }

    /// Where the links of the block lead.
    fileprivate var addresses: [String] {
        switch self {
        case let .paragraph(runs), let .heading(_, runs): runs.compactMap(\.href)
        case let .quote(blocks): blocks.flatMap(\.addresses)
        case let .list(_, items): items.joined().flatMap(\.addresses)
        case .code, .rule, .table: []
        }
    }
}

private typealias Scalars = [Unicode.Scalar]

/// The bounds of what the reader takes, as no message is trusted.
private enum MarkdownLimit {
    /// How deep quotes, lists and marks may go in each other.
    static let depth = 8
    static let address = 2048
    /// A row has every column of its table, so few characters ask for as many cells as they like.
    static let columns = 64
}

private extension Unicode.Scalar {
    /// White space as the other clients have it, which is not quite Unicode's.
    var isMarkdownSpace: Bool {
        switch value {
        case 0x20, 0x09...0x0D, 0xA0, 0x1680, 0x2000...0x200A, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF: true
        default: false
        }
    }

    /// A letter or a digit. The web reads one unit of a text at a time, which none beyond the first
    /// plane is, and an emoji beside a mark is no letter on any client.
    var isMarkdownWord: Bool {
        if self == "_" { return true }
        guard value <= 0xFFFF else { return false }
        return switch properties.generalCategory {
        case .uppercaseLetter, .lowercaseLetter, .titlecaseLetter, .modifierLetter, .otherLetter,
            .decimalNumber, .letterNumber, .otherNumber: true
        default: false
        }
    }

    var isMarkdownPunctuation: Bool {
        switch value {
        case 0x21...0x2F, 0x3A...0x40, 0x5B...0x60, 0x7B...0x7E: true
        default: false
        }
    }
}

private extension Scalars {
    var string: String {
        var text = String.UnicodeScalarView()
        text.append(contentsOf: self)
        return String(text)
    }

    /// The character at a place, or nil outside the text.
    subscript(at index: Int) -> Unicode.Scalar? { indices.contains(index) ? self[index] : nil }

    /// Outside the text there is nothing but space.
    func isSpace(_ index: Int) -> Bool { self[at: index]?.isMarkdownSpace ?? true }

    func isWord(_ index: Int) -> Bool { self[at: index]?.isMarkdownWord ?? false }

    func skipSpace(_ from: Int) -> Int {
        var end = from
        while end < count, isSpace(end) { end += 1 }
        return end
    }

    var trimmed: Scalars {
        let start = skipSpace(0)
        var end = count
        while end > start, isSpace(end - 1) { end -= 1 }
        return Scalars(self[start..<end])
    }

    /// How many times `mark` is repeated from a place.
    func runLength(_ from: Int, of mark: Unicode.Scalar) -> Int {
        var end = from
        while end < count, self[end] == mark { end += 1 }
        return end - from
    }

    /// Where the address from a place ends: at a space or at an angle bracket.
    func addressEnd(_ from: Int) -> Int {
        var end = from
        while end < count, !isSpace(end), self[end] != "<", self[end] != ">" { end += 1 }
        return end
    }

    /// How long the first of `schemes` is that the text has at a place, in whichever case.
    func scheme(at start: Int, _ schemes: [String]) -> Int? {
        schemes.first { scheme in
            zip(scheme.unicodeScalars, start...).allSatisfy { expected, index in
                self[at: index]?.properties.lowercaseMapping == String(expected)
            }
        }?.unicodeScalars.count
    }

    var isSafeAddress: Bool {
        guard let start = scheme(at: 0, webSchemes + ["mailto:"]) else { return false }
        return count > start && addressEnd(0) == count
    }

    /// Where the code that opens with `length` backticks at a place closes.
    func codeEnd(_ start: Int, length: Int) -> Int? {
        var index = start + length
        while index < count {
            let run = runLength(index, of: "`")
            if run == length { return index }
            index += Swift.max(run, 1)
        }
        return nil
    }

    /// Where what opens with `length` of `mark` before a place closes.
    func emphasisEnd(_ from: Int, mark: Unicode.Scalar, length: Int) -> Int? {
        var index = from
        while index < count {
            let character = self[index]
            if character == "\\" {
                index += 2
            } else if character == "`" {
                let run = runLength(index, of: "`")
                index = (codeEnd(index, length: run) ?? index) + run
            } else if character == mark {
                let run = runLength(index, of: mark)
                let closes = !isSpace(index - 1) && (mark != "_" || !isWord(index + run))
                // Of a longer run the inner emphasis takes the first ones: `**a *b***`.
                if closes, run >= length, index + run - length > from { return index + run - length }
                index += run
            } else {
                index += 1
            }
        }
        return nil
    }

    /// The text and the address of a link whose text opens at a place with `[`, and where it ends.
    func link(at start: Int) -> (label: Scalars, href: Scalars, end: Int)? {
        var depth = 0
        var close = start
        search: while close < count {
            switch self[close] {
            case "\\": close += 1
            case "[":
                depth += 1
                if depth > MarkdownLimit.depth { return nil }
            case "]":
                depth -= 1
                if depth == 0 { break search }
            default: break
            }
            close += 1
        }
        guard self[at: close + 1] == "(" else { return nil }
        let first = close + 2 + runLength(close + 2, of: " ")
        // An address may hold brackets of its own: `…/Rust_(language)`.
        var open = 0
        var end = first
        while !isSpace(end) {
            // No address goes on for this long, and looking for its end would for each that does
            // not end.
            if open > MarkdownLimit.depth || end - first > MarkdownLimit.address { return nil }
            if self[end] == "(" {
                open += 1
            } else if self[end] == ")" {
                if open == 0 { break }
                open -= 1
            }
            end += 1
        }
        var after = skipSpace(end)
        if after > end, let quote = self[at: after], quote == "\"" || quote == "'" {
            guard let title = self[(after + 1)...].firstIndex(of: quote) else { return nil }
            after = skipSpace(title + 1)
        }
        guard self[at: after] == ")" else { return nil }
        let bracketed = end - first > 1 && self[first] == "<" && self[end - 1] == ">"
        return (
            label: Scalars(self[(start + 1)..<close]),
            href: Scalars(bracketed ? self[(first + 1)..<(end - 1)] : self[first..<end]),
            end: after + 1
        )
    }

    /// Where the address of the web that starts at a place ends: before the punctuation of its
    /// sentence.
    func bareAddressEnd(_ start: Int) -> Int? {
        guard let length = scheme(at: start, webSchemes) else { return nil }
        var end = addressEnd(start)
        while end > start + length, ".,:;!?'\")]*_~`".unicodeScalars.contains(self[end - 1]) { end -= 1 }
        return end > start + length ? end : nil
    }
}

private let webSchemes = ["https://", "http://"]

/// The pieces of a text, each drawn as its marks say within `style`. What is deeper in marks than
/// the limit stays text, so that no message can ask for more than the reader can hold.
private func markdownRuns(_ text: Scalars, style: MarkdownRun = MarkdownRun(), depth: Int = 0) -> [MarkdownRun] {
    var runs: [MarkdownRun] = []
    func add(_ text: Scalars, _ style: MarkdownRun) {
        guard !text.isEmpty else { return }
        var run = style
        run.text = text.string
        runs.append(run)
    }
    guard depth <= MarkdownLimit.depth else {
        add(text, style)
        return runs
    }
    var plain = Scalars()
    func flush() {
        add(plain, style)
        plain.removeAll()
    }
    // The marks that nothing closes from here on, which are not looked for again.
    var unclosed: Set<String> = []
    func closing(_ mark: Unicode.Scalar, _ length: Int, _ find: () -> Int?) -> Int? {
        let key = "\(mark)\(length)"
        guard !unclosed.contains(key) else { return nil }
        let end = find()
        if end == nil { unclosed.insert(key) }
        return end
    }

    var at = 0
    while at < text.count {
        let character = text[at]
        let next = text[at: at + 1]
        if character == "\\", let next, next.isMarkdownPunctuation {
            plain.append(next)
            at += 2
            continue
        }
        if character == "`" {
            let length = text.runLength(at, of: "`")
            guard let end = closing("`", length, { text.codeEnd(at, length: length) }) else {
                plain += text[at..<(at + length)]
                at += length
                continue
            }
            flush()
            var code = text[(at + length)..<end].map { $0 == "\n" ? " " : $0 }
            // A space on both sides is there to keep a backtick of the code from the quotes.
            if code.first == " ", code.last == " ", code.contains(where: { $0 != " " }) {
                code = Scalars(code.dropFirst().dropLast())
            }
            var inner = style
            inner.code = true
            add(code, inner)
            at = end + length
            continue
        }
        // A picture is not loaded, which would tell its server that the message was read: its text
        // is a link to it.
        let bracket = character == "!" && next == "[" ? at + 1 : character == "[" ? at : nil
        if let link = bracket.flatMap({ text.link(at: $0) }) {
            flush()
            var inner = style
            if link.href.isSafeAddress { inner.href = link.href.string }
            runs += markdownRuns(link.label.isEmpty ? link.href : link.label, style: inner, depth: depth + 1)
            at = link.end
            continue
        }
        if character == "<" {
            let end = text.addressEnd(at + 1)
            let address = Scalars(text[(at + 1)..<end])
            if text[at: end] == ">", address.isSafeAddress {
                flush()
                var inner = style
                inner.href = address.string
                add(Scalars(address.dropFirst(address.scheme(at: 0, ["mailto:"]) ?? 0)), inner)
                at = end + 1
                continue
            }
        }
        if character == "h" || character == "H", style.href == nil, !text.isWord(at - 1),
            let end = text.bareAddressEnd(at)
        {
            flush()
            let address = Scalars(text[at..<end])
            var inner = style
            inner.href = address.string
            add(address, inner)
            at = end
            continue
        }
        if character == "*" || character == "_" || character == "~" {
            let length = text.runLength(at, of: character)
            let opens = !text.isSpace(at + length) && (character != "_" || !text.isWord(at - 1))
            let taken = character == "~" ? (length == 2 ? 2 : 0) : min(length, 3)
            let end = opens && taken > 0
                ? closing(character, taken) { text.emphasisEnd(at + taken, mark: character, length: taken) }
                : nil
            guard let end else {
                plain += text[at..<(at + length)]
                at += length
                continue
            }
            flush()
            var inner = style
            if character == "~" {
                inner.strike = true
            } else {
                if taken != 1 { inner.bold = true }
                if taken != 2 { inner.italic = true }
            }
            runs += markdownRuns(Scalars(text[(at + taken)..<end]), style: inner, depth: depth + 1)
            at = end + taken
            continue
        }
        plain.append(character)
        at += 1
    }
    flush()
    return runs
}

/// What a line starts, by the marks it opens with.
private extension Scalars {
    /// The line after the spaces that a mark may have before it, which are three.
    var unindented: Scalars? {
        let spaces = runLength(0, of: " ")
        return spaces > 3 ? nil : Scalars(dropFirst(spaces))
    }

    /// The mark that opens a block of code, how long it is, and the language after it.
    var fence: (mark: Unicode.Scalar, length: Int, language: String?)? {
        guard let line = unindented, let mark = line.first, mark == "`" || mark == "~" else { return nil }
        let length = line.runLength(0, of: mark)
        let info = Scalars(line.dropFirst(length)).trimmed
        guard length >= 3, !info.contains("`") else { return nil }
        let language = Scalars(info.prefix { !$0.isMarkdownSpace })
        return (mark, length, language.isEmpty ? nil : language.string)
    }

    func closesFence(_ mark: Unicode.Scalar, length: Int) -> Bool {
        guard let line = unindented else { return false }
        let closing = line.runLength(0, of: mark)
        return closing >= length && line.skipSpace(closing) == line.count
    }

    /// The level of a heading and its text, which may be closed by as many marks as one likes.
    var heading: (level: Int, text: Scalars)? {
        guard let line = unindented else { return nil }
        let level = line.runLength(0, of: "#")
        guard (1...6).contains(level), line.count == level || line[level] == " " else { return nil }
        let text = Scalars(line.dropFirst(level)).trimmed
        let open = (text.lastIndex { $0 != "#" } ?? -1) + 1
        let closed = open == 0 || (open < text.count && text[open - 1] == " ")
        return (level, closed ? Scalars(text.prefix(open)).trimmed : text)
    }

    var isRule: Bool {
        guard let line = unindented, let mark = line.first, mark == "-" || mark == "*" || mark == "_" else {
            return false
        }
        var marks = 0
        for character in line {
            if character == mark {
                marks += 1
            } else if !character.isMarkdownSpace {
                return false
            }
        }
        return marks >= 3
    }

    /// What the line quotes, or nil for one that quotes nothing.
    var quoted: Scalars? {
        guard let line = unindented, line.first == ">" else { return nil }
        return Scalars(line.dropFirst(line[at: 1] == " " ? 2 : 1))
    }

    var item: MarkdownItem? {
        guard let line = unindented, let first = line.first else { return nil }
        let bullet = first == "-" || first == "*" || first == "+" ? first : nil
        let digits = line.prefix { ("0"..."9").contains($0) }
        let mark: Int
        if bullet != nil {
            mark = 1
        } else if (1...9).contains(digits.count), let end = line[at: digits.count], end == "." || end == ")" {
            mark = digits.count + 1
        } else {
            return nil
        }
        let spaces = line.runLength(mark, of: " ")
        guard spaces > 0 || line.count == mark else { return nil }
        return MarkdownItem(
            bullet: bullet,
            number: Scalars(digits).string,
            length: count - line.count + mark + spaces,
            spaced: spaces > 0
        )
    }

    func without(_ mark: Unicode.Scalar) -> Scalars {
        let start = first == mark ? 1 : 0
        let end = count > start && last == mark ? count - 1 : count
        return Scalars(self[start..<end])
    }

    /// Whether the line parts the names of the columns of a table from its rows.
    var isDivider: Bool {
        trimmed.without("|").split(separator: "|", omittingEmptySubsequences: false).allSatisfy { cell in
            let dashes = Scalars(cell).trimmed.without(":")
            return !dashes.isEmpty && dashes.runLength(0, of: "-") == dashes.count
        }
    }

    /// The cells of a row of a table: between the bars that are not escaped.
    var cells: [String] {
        let line = trimmed
        let text = line.first == "|" ? Scalars(line.dropFirst()) : line
        var found: [Scalars] = []
        var cell = Scalars()
        var index = 0
        while index < text.count {
            if text[index] == "\\", text[at: index + 1] == "|" {
                cell.append("|")
                index += 1
            } else if text[index] == "|" {
                found.append(cell)
                cell.removeAll()
            } else {
                cell.append(text[index])
            }
            index += 1
        }
        if !cell.trimmed.isEmpty || text.last != "|" { found.append(cell) }
        // A cell is text, as everywhere in a table.
        return found.map { markdownRuns($0.trimmed).map(\.text).joined() }
    }
}

/// The mark that starts an item: a bullet, or the number of a list that has them.
private struct MarkdownItem {
    let bullet: Unicode.Scalar?
    let number: String
    /// How much of the line comes before the text of the item.
    let length: Int
    /// Whether anything follows the mark.
    let spaced: Bool
}

/// The blocks of a message written in Markdown: what agents write of CommonMark and of GitHub's
/// tables. HTML stays text, and so does whatever is not closed yet while the message streams in.
/// The other clients read the same, which `design/markdown-cases.json` holds them to.
func markdownBlocks(_ content: String) -> [MarkdownBlock] {
    var lines = [Scalars()]
    var before: Unicode.Scalar?
    for character in content.unicodeScalars {
        switch character {
        // A line end is one character here, two or none as it was written.
        case "\n" where before == "\r": break
        case "\n", "\r": lines.append(Scalars())
        case "\t": lines[lines.count - 1] += repeatElement(" ", count: 4)
        default: lines[lines.count - 1].append(character)
        }
        before = character
    }
    var parser = MarkdownParser(lines: lines, depth: 0)
    return parser.blocks()
}

/// Reads its lines from the first to the last, `depth` quotes and lists deep.
private struct MarkdownParser {
    let lines: [Scalars]
    let depth: Int
    private var next = 0

    init(lines: [Scalars], depth: Int) {
        self.lines = lines
        self.depth = depth
    }

    private func isBlank(_ index: Int) -> Bool {
        index >= lines.count || lines[index].skipSpace(0) == lines[index].count
    }

    mutating func blocks() -> [MarkdownBlock] {
        var blocks: [MarkdownBlock] = []
        var paragraph: [Scalars] = []
        func flush() {
            // A line of its own stays one: people and agents end one where they mean it.
            if !paragraph.isEmpty { blocks.append(.paragraph(markdownRuns(Scalars(paragraph.joined(separator: ["\n"]))))) }
            paragraph.removeAll()
        }
        while next < lines.count {
            if isBlank(next) {
                flush()
                next += 1
            } else if let block = block(inParagraph: !paragraph.isEmpty) {
                flush()
                blocks.append(block)
            } else {
                paragraph.append(lines[next].trimmed)
                next += 1
            }
        }
        flush()
        return blocks
    }

    /// The block that the next line starts, which is then read to its end, or nil for a line of
    /// text.
    private mutating func block(inParagraph: Bool) -> MarkdownBlock? {
        let line = lines[next]
        if let fence = line.fence {
            var inside: [Scalars] = []
            next += 1
            while next < lines.count, !lines[next].closesFence(fence.mark, length: fence.length) {
                inside.append(lines[next])
                next += 1
            }
            next += 1
            return .code(language: fence.language, Scalars(inside.joined(separator: ["\n"])).string)
        }
        if let heading = line.heading {
            next += 1
            return .heading(level: heading.level, markdownRuns(heading.text))
        }
        if line.isRule {
            next += 1
            return .rule
        }
        if depth < MarkdownLimit.depth {
            if line.quoted != nil { return quote() }
            // Within a paragraph a number starts a list only at one, so that a year does not.
            if let item = line.item,
                !inParagraph || (item.spaced && (item.bullet != nil || item.number == "1"))
            {
                return list(item)
            }
        }
        return inParagraph ? nil : table()
    }

    private mutating func quote() -> MarkdownBlock {
        var inside: [Scalars] = []
        while next < lines.count, let quoted = lines[next].quoted {
            inside.append(quoted)
            next += 1
        }
        var parser = MarkdownParser(lines: inside, depth: depth + 1)
        return .quote(parser.blocks())
    }

    private mutating func list(_ first: MarkdownItem) -> MarkdownBlock {
        var items: [[MarkdownBlock]] = []
        while next < lines.count, let item = lines[next].item, item.bullet == first.bullet, !lines[next].isRule {
            var parser = MarkdownParser(lines: itemLines(item), depth: depth + 1)
            items.append(parser.blocks())
            while next < lines.count, isBlank(next) { next += 1 }
        }
        return .list(start: Int(first.number), items: items)
    }

    /// The lines of the item that starts here, without what they are moved in by.
    private mutating func itemLines(_ item: MarkdownItem) -> [Scalars] {
        let indent = item.length + (item.spaced ? 0 : 1)
        var inside = [Scalars(lines[next].dropFirst(item.length))]
        next += 1
        while next < lines.count {
            let line = lines[next]
            let room = line.skipSpace(0)
            if isBlank(next) {
                // A line between items, or in one that goes on after it.
                if isBlank(next + 1) { break }
                inside.append([])
            } else if room >= min(indent, 2) || (room > 0 && Scalars(line.dropFirst(room)).item != nil) {
                inside.append(Scalars(line.dropFirst(min(room, indent))))
            } else if line.item != nil || isBlank(next - 1) || line.fence != nil || line.heading != nil
                || line.quoted != nil || line.isRule
            {
                break
            } else {
                inside.append(line)
            }
            next += 1
        }
        return inside
    }

    private mutating func table() -> MarkdownBlock? {
        guard lines[next].contains("|"), next + 1 < lines.count, lines[next + 1].isDivider else { return nil }
        let header = lines[next].cells
        let ends = lines[next + 1].cells.map { $0.hasSuffix(":") }
        guard header.count == ends.count, header.count <= MarkdownLimit.columns else { return nil }
        next += 2
        var rows: [[String]] = []
        while next < lines.count, lines[next].contains("|") {
            let row = lines[next].cells
            rows.append(header.indices.map { $0 < row.count ? row[$0] : "" })
            next += 1
        }
        return .table(ends: ends, header: header, rows: rows)
    }
}

/// What a message in Markdown says, without its marks: for a screen reader, or to copy.
func markdownText(_ blocks: [MarkdownBlock]) -> String {
    blocks.flatMap { block -> [String] in
        switch block {
        case let .paragraph(runs), let .heading(_, runs): [runs.map(\.text).joined()]
        case let .code(_, text): [text]
        case let .quote(blocks): [markdownText(blocks)]
        case let .list(_, items): items.map(markdownText)
        case let .table(_, header, rows): ([header] + rows).map { $0.joined(separator: " ") }
        // A rule says nothing.
        case .rule: []
        }
    }
    .joined(separator: "\n")
}
