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
    private let author: String?
    private let timestamp: String?
    private let streaming: Bool
    private let branchIndex: Int?
    private let branchCount: Int?
    private let feedback: AcmeMessageFeedback?
    private let onBranchChange: ((Int) -> Void)?
    private let onCopy: (() -> Void)?
    private let onRegenerate: (() -> Void)?
    private let onFeedback: ((AcmeMessageFeedback) -> Void)?
    private let extraContent: () -> Content
    private let hasExtraContent: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.acmeFeedArrival) private var arrival

    public init(
        role: AcmeMessageRole,
        content text: String,
        author: String? = nil,
        timestamp: String? = nil,
        streaming: Bool = false,
        branchIndex: Int? = nil,
        branchCount: Int? = nil,
        feedback: AcmeMessageFeedback? = nil,
        onBranchChange: ((Int) -> Void)? = nil,
        onCopy: (() -> Void)? = nil,
        onRegenerate: (() -> Void)? = nil,
        onFeedback: ((AcmeMessageFeedback) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.role = role
        self.text = text
        self.author = author
        self.timestamp = timestamp
        self.streaming = streaming
        self.branchIndex = branchIndex
        self.branchCount = branchCount
        self.feedback = feedback
        self.onBranchChange = onBranchChange
        self.onCopy = onCopy
        self.onRegenerate = onRegenerate
        self.onFeedback = onFeedback
        self.extraContent = content
        self.hasExtraContent = true
    }

    private func announce() {
        UIAccessibility.post(
            notification: .announcement,
            argument: "\(author ?? defaultAuthor): \(text)"
        )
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

            if streaming {
                StreamingText(text: text, color: bubbleTextColor(colors: c))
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
        author: String? = nil,
        timestamp: String? = nil,
        streaming: Bool = false,
        branchIndex: Int? = nil,
        branchCount: Int? = nil,
        feedback: AcmeMessageFeedback? = nil,
        onBranchChange: ((Int) -> Void)? = nil,
        onCopy: (() -> Void)? = nil,
        onRegenerate: (() -> Void)? = nil,
        onFeedback: ((AcmeMessageFeedback) -> Void)? = nil
    ) {
        self.role = role
        self.text = text
        self.author = author
        self.timestamp = timestamp
        self.streaming = streaming
        self.branchIndex = branchIndex
        self.branchCount = branchCount
        self.feedback = feedback
        self.onBranchChange = onBranchChange
        self.onCopy = onCopy
        self.onRegenerate = onRegenerate
        self.onFeedback = onFeedback
        self.extraContent = { EmptyView() }
        self.hasExtraContent = false
    }
}

/// Text that is still arriving, with a cursor after its last letter that fades out and back.
private struct StreamingText: View {
    let text: String
    let color: Color

    @State private var faded = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight

    var body: some View {
        // Two texts of the same letters break into the same lines, so the cursor of the second,
        // the only one that fades, is where the first leaves room for it.
        ZStack(alignment: .topLeading) {
            line(text: color, cursor: .clear)
                .accessibilityLabel(text)
            line(text: .clear, cursor: color)
                .opacity(faded ? 0 : 1)
                .accessibilityHidden(true)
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

    private func line(text textColor: Color, cursor cursorColor: Color) -> some View {
        let token = theme.typography.body
        // The joiner keeps the cursor on the line of the last letter.
        let letters = SwiftUI.Text(text).foregroundColor(textColor)
            + SwiftUI.Text("\u{2060}\u{258D}").foregroundColor(cursorColor)
        return letters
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
