import SwiftUI

/// Scrollable feed for agent and user messages with stick-to-bottom behavior and a jump-to-latest control.
public struct AcmeConversation<Content: View>: View {
    private let label: String
    private let empty: String?
    private let streaming: Bool
    private let atBottom: Bool
    private let jumpToLatestLabel: String?
    private let onJumpToLatest: (() -> Void)?
    private let content: () -> Content
    private let hasContent: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String,
        empty: String? = nil,
        streaming: Bool = false,
        atBottom: Bool = true,
        jumpToLatestLabel: String? = nil,
        onJumpToLatest: (() -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.label = label
        self.empty = empty
        self.streaming = streaming
        self.atBottom = atBottom
        self.jumpToLatestLabel = jumpToLatestLabel
        self.onJumpToLatest = onJumpToLatest
        self.content = content
        self.hasContent = true
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        ZStack(alignment: .bottom) {
            ScrollView(.vertical) {
                VStack(alignment: .leading, spacing: theme.space.s3) {
                    if hasContent {
                        content()
                    } else if let empty, !empty.isEmpty {
                        AcmeText(empty, variant: .body, tone: .secondary)
                            .frame(maxWidth: .infinity, alignment: .center)
                            .padding(.vertical, theme.space.s6)
                    }

                    if streaming {
                        HStack(spacing: theme.space.s2) {
                            AcmeSpinner(size: .sm)
                            AcmeText("Streaming…", variant: .detail, tone: .secondary)
                        }
                        .padding(.top, theme.space.s1)
                    }
                }
                .padding(theme.space.s3)
                .frame(maxWidth: .infinity, alignment: .leading)
            }

            if !atBottom, let onJumpToLatest {
                AcmeButton(
                    jumpToLatestLabel ?? labels.jumpToLatest,
                    variant: .secondary,
                    size: .sm,
                    iconStart: .arrowDown,
                    action: onJumpToLatest
                )
                .padding(.bottom, theme.space.s3)
            }
        }
        .background(c.backgroundBase)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}

public extension AcmeConversation where Content == EmptyView {
    init(
        label: String,
        empty: String? = nil,
        streaming: Bool = false,
        atBottom: Bool = true,
        jumpToLatestLabel: String? = nil,
        onJumpToLatest: (() -> Void)? = nil
    ) {
        self.label = label
        self.empty = empty
        self.streaming = streaming
        self.atBottom = atBottom
        self.jumpToLatestLabel = jumpToLatestLabel
        self.onJumpToLatest = onJumpToLatest
        self.content = { EmptyView() }
        self.hasContent = false
    }
}
