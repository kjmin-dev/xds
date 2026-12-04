import SwiftUI

/// Surface container with optional media header, title, description, body content, and actions.
public struct AcmeCard<Media: View, Content: View, Actions: View>: View {
    private let title: String?
    private let description: String?
    private let flush: Bool
    private let selected: Bool
    private let onPress: (() -> Void)?
    private let media: Media?
    private let content: Content?
    private let actions: Actions?

    @Environment(\.acmeTheme) private var theme

    public init(
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder media: () -> Media,
        @ViewBuilder content: () -> Content,
        @ViewBuilder actions: () -> Actions
    ) {
        self.title = title
        self.description = description
        self.flush = flush
        self.selected = selected
        self.onPress = onPress
        self.media = media()
        self.content = content()
        self.actions = actions()
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)

        let bodyContent = VStack(alignment: .leading, spacing: 0) {
            if let media, !(Media.self == EmptyView.self) {
                media
            }

            let hasInner =
                title != nil || description != nil
                || !(Content.self == EmptyView.self)
                || !(Actions.self == EmptyView.self)

            if hasInner {
                VStack(alignment: .leading, spacing: theme.space.s2) {
                    if let title {
                        AcmeText(title, variant: .heading, tone: .primary)
                    }
                    if let description {
                        AcmeText(description, variant: .detail, tone: .secondary)
                    }
                    if let content, !(Content.self == EmptyView.self) {
                        content
                    }
                    if let actions, !(Actions.self == EmptyView.self) {
                        HStack(spacing: theme.space.s2) {
                            actions
                        }
                        .padding(.top, theme.space.s1)
                    }
                }
                .padding(flush ? 0 : theme.space.s4)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }

        if let onPress {
            SwiftUI.Button(action: onPress) {
                bodyContent
            }
            .buttonStyle(CardButtonStyle(theme: theme, selected: selected, shape: shape))
            .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
        } else {
            bodyContent
                .background(shape.fill(c.backgroundSurface))
                .clipShape(shape)
                .overlay(
                    shape.strokeBorder(
                        selected ? c.cardBorderSelected : c.borderDefault,
                        lineWidth: selected ? theme.border.widthThick : theme.border.widthThin
                    )
                )
                .acmeShadow(theme.shadow.subtle)
        }
    }
}

private struct CardButtonStyle: ButtonStyle {
    let theme: AcmeThemeData
    let selected: Bool
    let shape: RoundedRectangle

    func makeBody(configuration: Configuration) -> some View {
        let c = theme.colors
        configuration.label
            .background(
                shape.fill(
                    configuration.isPressed ? c.cardBackgroundPressed : c.backgroundSurface
                )
            )
            .clipShape(shape)
            .overlay(
                shape.strokeBorder(
                    selected ? c.cardBorderSelected : c.borderDefault,
                    lineWidth: selected ? theme.border.widthThick : theme.border.widthThin
                )
            )
            .acmeShadow(theme.shadow.subtle)
            .scaleEffect(configuration.isPressed ? theme.motion.pressScale : 1)
            .animation(
                theme.animation(theme.motion.easingStandard, duration: theme.motion.durationFast),
                value: configuration.isPressed
            )
    }
}

public extension AcmeCard where Media == EmptyView, Actions == EmptyView {
    init(
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.title = title
        self.description = description
        self.flush = flush
        self.selected = selected
        self.onPress = onPress
        self.media = nil
        self.content = content()
        self.actions = nil
    }
}

public extension AcmeCard where Media == EmptyView, Content == EmptyView, Actions == EmptyView {
    init(
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil
    ) {
        self.title = title
        self.description = description
        self.flush = flush
        self.selected = selected
        self.onPress = onPress
        self.media = nil
        self.content = nil
        self.actions = nil
    }
}

public extension AcmeCard where Media == EmptyView {
    init(
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder content: () -> Content,
        @ViewBuilder actions: () -> Actions
    ) {
        self.title = title
        self.description = description
        self.flush = flush
        self.selected = selected
        self.onPress = onPress
        self.media = nil
        self.content = content()
        self.actions = actions()
    }
}
