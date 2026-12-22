import SwiftUI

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

    private var defaultAuthor: String {
        switch role {
        case .user: return "User"
        case .assistant: return "Assistant"
        case .system: return "System"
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

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let displayAuthor = author ?? defaultAuthor
        let showBranches = (branchCount ?? 0) > 1 && branchIndex != nil && onBranchChange != nil
        let showActions = showBranches || onCopy != nil || onRegenerate != nil || onFeedback != nil

        VStack(alignment: .leading, spacing: theme.space.s2) {
            HStack(spacing: theme.space.s2) {
                AcmeText(displayAuthor, variant: .label, tone: .inherit, color: bubbleTextColor(colors: c))
                if let timestamp, !timestamp.isEmpty {
                    AcmeText(timestamp, variant: .footnote, tone: .secondary)
                }
                Spacer(minLength: 0)
                if streaming {
                    AcmeSpinner(size: .sm, color: bubbleTextColor(colors: c))
                }
            }

            AcmeText(text, variant: .body, tone: .inherit, color: bubbleTextColor(colors: c))

            if hasExtraContent {
                extraContent()
            }

            if showActions {
                HStack(spacing: theme.space.s1_5) {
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
