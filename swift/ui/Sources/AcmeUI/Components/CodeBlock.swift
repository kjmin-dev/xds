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

    struct CodeLine: Identifiable {
        let number: Int
        let text: String
        /// Not the text: code that streams in changes its last line with every chunk, and a line
        /// whose identity changes is a row made again.
        var id: Int { number }
    }

    static func lines(of code: String) -> [CodeLine] {
        code.components(separatedBy: "\n").enumerated().map { index, text in
            CodeLine(number: index + 1, text: text)
        }
    }

    public var body: some View {
        let c = theme.colors
        let lines = Self.lines(of: code)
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
                VStack(alignment: .leading, spacing: 2) {
                    ForEach(lines) { line in
                        HStack(alignment: .top, spacing: theme.space.s2) {
                            if showLineNumbers {
                                SwiftUI.Text("\(line.number)")
                                    .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                                    .foregroundStyle(c.textSecondary)
                                    .frame(minWidth: theme.space.s6, alignment: .trailing)
                            }
                            SwiftUI.Text(line.text.isEmpty ? " " : line.text)
                                .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                                .foregroundStyle(c.textPrimary)
                        }
                    }
                }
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
