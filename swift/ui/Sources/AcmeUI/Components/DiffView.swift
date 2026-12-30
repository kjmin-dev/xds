import SwiftUI

public enum AcmeDiffViewLayout: String, Sendable, Hashable, CaseIterable {
    case unified
    case split
}

public enum AcmeDiffLineType: String, Sendable, Hashable, CaseIterable {
    case context
    case added
    case removed
}

public struct AcmeDiffLine: Sendable, Equatable, Hashable {
    public let type: AcmeDiffLineType
    public let content: String
    public let oldLine: Int?
    public let newLine: Int?

    public init(
        type: AcmeDiffLineType,
        content: String,
        oldLine: Int? = nil,
        newLine: Int? = nil
    ) {
        self.type = type
        self.content = content
        self.oldLine = oldLine
        self.newLine = newLine
    }
}

/// Displays code or text additions and removals in a unified or split diff layout with optional line numbers.
public struct AcmeDiffView: View {
    private let label: String
    private let lines: [AcmeDiffLine]
    private let filename: String?
    private let layout: AcmeDiffViewLayout?
    private let showLineNumbers: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        lines: [AcmeDiffLine],
        filename: String? = nil,
        layout: AcmeDiffViewLayout? = nil,
        showLineNumbers: Bool = true
    ) {
        self.label = label
        self.lines = lines
        self.filename = filename
        self.layout = layout
        self.showLineNumbers = showLineNumbers
    }

    private var resolvedLayout: AcmeDiffViewLayout {
        layout ?? defaults.diffView.layout ?? .unified
    }

    private func prefix(for type: AcmeDiffLineType) -> String {
        switch type {
        case .added: return "+"
        case .removed: return "-"
        case .context: return " "
        }
    }

    private func rowBackground(for type: AcmeDiffLineType, colors c: ColorTokens) -> Color {
        switch type {
        case .added: return c.diffAddedBg
        case .removed: return c.diffRemovedBg
        case .context: return Color.clear
        }
    }

    private func rowTextColor(for type: AcmeDiffLineType, colors c: ColorTokens) -> Color {
        switch type {
        case .added: return c.diffAddedText
        case .removed: return c.diffRemovedText
        case .context: return c.textPrimary
        }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: 0) {
            if let filename, !filename.isEmpty {
                HStack(spacing: theme.space.s2) {
                    AcmeIcon(.fileText, size: .sm, color: c.textSecondary)
                    AcmeText(filename, variant: .label, tone: .primary, lineLimit: 1)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, theme.space.s3)
                .padding(.vertical, theme.space.s2)
                .background(c.tableHeaderBackground)

                Rectangle()
                    .fill(c.borderDefault)
                    .frame(height: theme.border.widthThin)
            }

            if resolvedLayout == .split {
                splitBody(colors: c)
            } else {
                ScrollView(.horizontal, showsIndicators: true) {
                    unifiedBody(colors: c)
                }
            }
        }
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private func unifiedBody(colors c: ColorTokens) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(lines.enumerated()), id: \.offset) { _, line in
                HStack(alignment: .top, spacing: theme.space.s2) {
                    if showLineNumbers {
                        SwiftUI.Text(line.oldLine.map(String.init) ?? "")
                            .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                            .foregroundStyle(c.diffGutter)
                            .frame(width: theme.space.s6, alignment: .trailing)
                        SwiftUI.Text(line.newLine.map(String.init) ?? "")
                            .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                            .foregroundStyle(c.diffGutter)
                            .frame(width: theme.space.s6, alignment: .trailing)
                    }
                    SwiftUI.Text(prefix(for: line.type))
                        .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                        .foregroundStyle(rowTextColor(for: line.type, colors: c))
                        .frame(width: theme.space.s3, alignment: .center)
                    SwiftUI.Text(line.content.isEmpty ? " " : line.content)
                        .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                        .foregroundStyle(rowTextColor(for: line.type, colors: c))
                }
                .padding(.horizontal, theme.space.s2_5)
                .padding(.vertical, 2)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(rowBackground(for: line.type, colors: c))
            }
        }
        .padding(.vertical, theme.space.s1_5)
    }

    /// The rows of the split view: removals with the additions after them beside, and what did not
    /// change on both sides.
    nonisolated static func splitRows(
        _ lines: [AcmeDiffLine]
    ) -> [(left: AcmeDiffLine?, right: AcmeDiffLine?)] {
        var rows: [(left: AcmeDiffLine?, right: AcmeDiffLine?)] = []
        var removed: [AcmeDiffLine] = []
        var added: [AcmeDiffLine] = []
        func pair() {
            for index in 0..<max(removed.count, added.count) {
                rows.append((
                    index < removed.count ? removed[index] : nil,
                    index < added.count ? added[index] : nil
                ))
            }
            removed = []
            added = []
        }
        for line in lines {
            switch line.type {
            case .added:
                added.append(line)
            case .removed:
                if !added.isEmpty { pair() }
                removed.append(line)
            case .context:
                pair()
                rows.append((line, line))
            }
        }
        pair()
        return rows
    }

    /// Each side has half of the width, so that both are in view to be compared, and a line that is
    /// too long wraps in it.
    private func splitBody(colors c: ColorTokens) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(Self.splitRows(lines).enumerated()), id: \.offset) { _, row in
                HStack(spacing: 0) {
                    splitCell(line: row.left, isLeft: true, colors: c)
                    Rectangle()
                        .fill(c.borderDefault)
                        .frame(width: theme.border.widthThin)
                    splitCell(line: row.right, isLeft: false, colors: c)
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.vertical, theme.space.s1_5)
    }

    private func splitCell(line: AcmeDiffLine?, isLeft: Bool, colors c: ColorTokens) -> some View {
        let bg = line.map { rowBackground(for: $0.type, colors: c) } ?? Color.clear
        let fg = line.map { rowTextColor(for: $0.type, colors: c) } ?? c.textSecondary
        let num = isLeft ? line?.oldLine : line?.newLine
        let sign = line.map { prefix(for: $0.type) } ?? " "

        return HStack(alignment: .top, spacing: theme.space.s1_5) {
            if showLineNumbers {
                SwiftUI.Text(num.map(String.init) ?? "")
                    .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                    .foregroundStyle(c.diffGutter)
                    .frame(width: theme.space.s6, alignment: .trailing)
            }
            SwiftUI.Text(sign)
                .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                .foregroundStyle(fg)
                .frame(width: theme.space.s3, alignment: .center)
            SwiftUI.Text(line?.content.isEmpty == false ? line!.content : " ")
                .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                .foregroundStyle(fg)
        }
        .padding(.horizontal, theme.space.s2)
        .padding(.vertical, 2)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(bg)
    }
}
