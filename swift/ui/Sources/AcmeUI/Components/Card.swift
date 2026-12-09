import SwiftUI

/// Surface container with optional media header, title, description, body content, and actions.
public struct AcmeCard<Media: View, Content: View, Actions: View>: View {
    private let variant: CardVariantStyle?
    private let title: String?
    private let description: String?
    private let flush: Bool
    private let selected: Bool
    private let onPress: (() -> Void)?
    private let media: Media?
    private let content: Content?
    private let actions: Actions?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        variant: CardVariantStyle? = nil,
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder media: () -> Media,
        @ViewBuilder content: () -> Content,
        @ViewBuilder actions: () -> Actions
    ) {
        self.variant = variant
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
        let effectiveVariant = variant ?? defaults.card.resolvedVariant() ?? .builtIn(.standard)
        let resolved = resolveCardAppearance(effectiveVariant, theme: theme)
        let shape = RoundedRectangle(cornerRadius: resolved.radius, style: .continuous)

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
            .buttonStyle(CardButtonStyle(theme: theme, resolved: resolved, selected: selected, shape: shape))
            .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
        } else {
            let borderColor = selected ? resolved.selectedBorderColor : resolved.borderColor
            let borderWidth = selected ? theme.border.widthThick : resolved.borderWidth
            let activeShadow = selected ? resolved.selectedShadow : resolved.shadow
            bodyContent
                .background(shape.fill(selected ? resolved.selectedBackground : resolved.background))
                .clipShape(shape)
                .overlay {
                    if let borderColor, borderWidth > 0 {
                        shape.strokeBorder(borderColor, lineWidth: borderWidth)
                    }
                }
                .modifier(OptionalShadowModifier(shadow: activeShadow))
        }
    }
}

private struct OptionalShadowModifier: ViewModifier {
    let shadow: ShadowToken?
    func body(content: Content) -> some View {
        if let shadow {
            content.acmeShadow(shadow)
        } else {
            content
        }
    }
}

private struct CardButtonStyle: ButtonStyle {
    let theme: AcmeThemeData
    let resolved: ResolvedCardAppearance
    let selected: Bool
    let shape: RoundedRectangle

    func makeBody(configuration: Configuration) -> some View {
        let fill = configuration.isPressed
            ? resolved.pressedBackground
            : (selected ? resolved.selectedBackground : resolved.background)
        let borderColor = selected
            ? resolved.selectedBorderColor
            : (configuration.isPressed ? resolved.pressedBorderColor : resolved.borderColor)
        let borderWidth = selected ? theme.border.widthThick : resolved.borderWidth
        let activeShadow = configuration.isPressed
            ? resolved.pressedShadow
            : (selected ? resolved.selectedShadow : resolved.shadow)
        configuration.label
            .background(shape.fill(fill))
            .clipShape(shape)
            .overlay {
                if let borderColor, borderWidth > 0 {
                    shape.strokeBorder(borderColor, lineWidth: borderWidth)
                }
            }
            .modifier(OptionalShadowModifier(shadow: activeShadow))
            .scaleEffect(configuration.isPressed ? theme.motion.pressScale : 1)
            .animation(
                theme.animation(theme.motion.easingStandard, duration: theme.motion.durationFast),
                value: configuration.isPressed
            )
    }
}

public extension AcmeCard where Media == EmptyView, Actions == EmptyView {
    init(
        variant: CardVariantStyle? = nil,
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.variant = variant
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
        variant: CardVariantStyle? = nil,
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil
    ) {
        self.variant = variant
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
        variant: CardVariantStyle? = nil,
        title: String? = nil,
        description: String? = nil,
        flush: Bool = false,
        selected: Bool = false,
        onPress: (() -> Void)? = nil,
        @ViewBuilder content: () -> Content,
        @ViewBuilder actions: () -> Actions
    ) {
        self.variant = variant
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
