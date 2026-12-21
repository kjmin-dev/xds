import SwiftUI

public enum AcmeSwipeActionTone: String, Sendable, Hashable, CaseIterable {
    case accent
    case danger
}

public struct AcmeSwipeAction: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let tone: AcmeSwipeActionTone
    public let icon: IconName?

    public init(id: String, label: String, tone: AcmeSwipeActionTone = .accent, icon: IconName? = nil) {
        self.id = id
        self.label = label
        self.tone = tone
        self.icon = icon
    }
}

/// Touch-native list row container revealing leading and trailing contextual swipe actions.
public struct AcmeSwipeableRow<Content: View>: View {
    private let label: String
    private let leadingActions: [AcmeSwipeAction]
    private let trailingActions: [AcmeSwipeAction]
    private let onAction: ((String) -> Void)?
    private let content: () -> Content

    @State private var offsetX: CGFloat = 0
    @Environment(\.acmeTheme) private var theme

    public init(
        label: String,
        leadingActions: [AcmeSwipeAction] = [],
        trailingActions: [AcmeSwipeAction] = [],
        onAction: ((String) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.label = label
        self.leadingActions = leadingActions
        self.trailingActions = trailingActions
        self.onAction = onAction
        self.content = content
    }

    private func actionBackground(_ tone: AcmeSwipeActionTone) -> Color {
        switch tone {
        case .accent: theme.colors.swipeAccentBg
        case .danger: theme.colors.swipeDangerBg
        }
    }

    private func actionForeground(_ tone: AcmeSwipeActionTone) -> Color {
        switch tone {
        case .accent: theme.colors.swipeAccentText
        case .danger: theme.colors.swipeDangerText
        }
    }

    private func trigger(_ action: AcmeSwipeAction) {
        AcmeHaptics.impactLight()
        withAnimation(theme.fastSpring) {
            offsetX = 0
        }
        onAction?(action.id)
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let actionWidth: CGFloat = 84

        ZStack {
            HStack(spacing: 0) {
                if !leadingActions.isEmpty {
                    HStack(spacing: 0) {
                        ForEach(leadingActions) { action in
                            actionButton(action, width: actionWidth)
                        }
                    }
                }
                Spacer(minLength: 0)
                if !trailingActions.isEmpty {
                    HStack(spacing: 0) {
                        ForEach(trailingActions) { action in
                            actionButton(action, width: actionWidth)
                        }
                    }
                }
            }

            content()
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(c.backgroundSurface)
                .offset(x: offsetX)
                .gesture(
                    DragGesture(minimumDistance: 12)
                        .onChanged { value in
                            let maxLeading = CGFloat(leadingActions.count) * actionWidth
                            let maxTrailing = CGFloat(trailingActions.count) * actionWidth
                            let clamped = min(maxLeading, max(-maxTrailing, value.translation.width))
                            offsetX = clamped
                        }
                        .onEnded { value in
                            let maxLeading = CGFloat(leadingActions.count) * actionWidth
                            let maxTrailing = CGFloat(trailingActions.count) * actionWidth
                            withAnimation(theme.fastSpring) {
                                if value.translation.width > 40, maxLeading > 0 {
                                    offsetX = maxLeading
                                } else if value.translation.width < -40, maxTrailing > 0 {
                                    offsetX = -maxTrailing
                                } else {
                                    offsetX = 0
                                }
                            }
                        }
                )
        }
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private func actionButton(_ action: AcmeSwipeAction, width: CGFloat) -> some View {
        SwiftUI.Button {
            trigger(action)
        } label: {
            VStack(spacing: theme.space.s1) {
                if let icon = action.icon {
                    AcmeIcon(icon, size: .sm, color: actionForeground(action.tone))
                }
                SwiftUI.Text(action.label)
                    .font(.system(size: theme.typography.detail.fontSize, weight: .semibold))
                    .foregroundStyle(actionForeground(action.tone))
                    .lineLimit(1)
            }
            .frame(width: width)
            .frame(maxHeight: .infinity)
            .background(actionBackground(action.tone))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(action.label)
    }
}
