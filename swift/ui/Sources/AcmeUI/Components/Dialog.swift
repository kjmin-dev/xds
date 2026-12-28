import SwiftUI

/// Centered modal dialog with title, optional description, body content, and action buttons.
///
/// A tap outside closes it unless `dismissOnPressOutside` is off, for a form that a stray tap should
/// not lose; its close button and VoiceOver's escape gesture still do. With `dismissible` off
/// nothing but its actions closes it.
public struct AcmeDialog<Content: View, Actions: View>: View {
    @Binding private var open: Bool
    private let title: String
    private let description: String?
    private let dismissible: Bool
    private let dismissOnPressOutside: Bool
    private let onClose: (() -> Void)?
    private let content: () -> Content
    private let actions: () -> Actions

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.acmeGlassBlurOverride) private var glassBlurOverride
    @Environment(\.acmeGlassSheetCoordinator) private var sheetCoordinator
    @Environment(\.acmeInlineOverlays) private var inlineOverlays

    public init(
        open: Binding<Bool>,
        title: String,
        description: String? = nil,
        dismissible: Bool = true,
        dismissOnPressOutside: Bool = true,
        onClose: (() -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content,
        @ViewBuilder actions: @escaping () -> Actions
    ) {
        self._open = open
        self.title = title
        self.description = description
        self.dismissible = dismissible
        self.dismissOnPressOutside = dismissOnPressOutside
        self.onClose = onClose
        self.content = content
        self.actions = actions
    }

    private func close() {
        open = false
        onClose?()
    }

    public var body: some View {
        Color.clear
            .frame(width: 0, height: 0)
            .acmeOverlayPresentation(
                isPresented: open,
                inline: inlineOverlays,
                theme: theme,
                defaults: defaults,
                labels: labels,
                colorScheme: colorScheme,
                layoutDirection: layoutDirection,
                glassBlurOverride: glassBlurOverride,
                sheetCoordinator: sheetCoordinator
            ) {
                AcmeDialogOverlay(
                    title: title,
                    description: description,
                    dismissible: dismissible,
                    dismissOnPressOutside: dismissOnPressOutside,
                    closeLabel: labels.close,
                    onClose: close,
                    content: content,
                    actions: actions
                )
            }
    }
}

public struct AcmeDialogOverlay<Content: View, Actions: View>: View {
    private let title: String
    private let description: String?
    private let dismissible: Bool
    private let dismissOnPressOutside: Bool
    private let closeLabel: String?
    private let onClose: () -> Void
    private let content: () -> Content
    private let actions: () -> Actions

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        title: String,
        description: String? = nil,
        dismissible: Bool = true,
        dismissOnPressOutside: Bool = true,
        closeLabel: String? = nil,
        onClose: @escaping () -> Void,
        @ViewBuilder content: @escaping () -> Content,
        @ViewBuilder actions: @escaping () -> Actions
    ) {
        self.title = title
        self.description = description
        self.dismissible = dismissible
        self.dismissOnPressOutside = dismissOnPressOutside
        self.closeLabel = closeLabel
        self.onClose = onClose
        self.content = content
        self.actions = actions
    }

    private var closesOutside: Bool { dismissible && dismissOnPressOutside }

    /// What a tap on the scrim does.
    func pressOutside() {
        if closesOutside { onClose() }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)

        ZStack {
            c.scrim
                .ignoresSafeArea()
                .onTapGesture(perform: pressOutside)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(closesOutside ? closeLabel ?? labels.close : "")
                .accessibilityHidden(!closesOutside)

            VStack(alignment: .leading, spacing: theme.space.s3) {
                HStack(alignment: .top, spacing: theme.space.s2) {
                    AcmeText.styled(title, variant: .title, tone: .inherit, color: c.dialogTitle)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .accessibilityAddTraits(.isHeader)
                    if dismissible {
                        AcmeIconButton(
                            icon: .x,
                            label: closeLabel ?? labels.close,
                            variant: .ghost,
                            size: .sm,
                            action: onClose
                        )
                    }
                }

                if let description {
                    AcmeText.styled(description, variant: .body, tone: .inherit, color: c.dialogText)
                }

                if !(Content.self == EmptyView.self) {
                    content()
                }

                if !(Actions.self == EmptyView.self) {
                    HStack(spacing: theme.space.s2) {
                        Spacer(minLength: 0)
                        actions()
                    }
                    .padding(.top, theme.space.s2)
                }
            }
            .padding(theme.space.s5)
            .frame(maxWidth: theme.sizes.dialog)
            .background(shape.fill(c.dialogBackground))
            .overlay(shape.strokeBorder(c.dialogBorder, lineWidth: theme.border.widthThin))
            .acmeShadow(theme.shadow.overlay)
            .padding(.horizontal, theme.space.s4)
            .accessibilityAddTraits(.isModal)
            .accessibilityAction(.escape) {
                if dismissible { onClose() }
            }
        }
    }
}

public extension AcmeDialog where Content == EmptyView {
    init(
        open: Binding<Bool>,
        title: String,
        description: String? = nil,
        dismissible: Bool = true,
        dismissOnPressOutside: Bool = true,
        onClose: (() -> Void)? = nil,
        @ViewBuilder actions: @escaping () -> Actions
    ) {
        self._open = open
        self.title = title
        self.description = description
        self.dismissible = dismissible
        self.dismissOnPressOutside = dismissOnPressOutside
        self.onClose = onClose
        self.content = { EmptyView() }
        self.actions = actions
    }
}
