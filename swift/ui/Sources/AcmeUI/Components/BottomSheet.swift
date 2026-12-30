import SwiftUI

/// Touch bottom sheet supporting solid and adaptive glass surfaces, spring drag-to-dismiss,
/// VoiceOver modal semantics, and glass sheet layer coordination.
public struct AcmeBottomSheet<SheetContent: View>: View {
    @Binding private var open: Bool
    private let title: String?
    private let surface: Surface
    private let closeLabel: String?
    private let onClose: (() -> Void)?
    private let content: () -> SheetContent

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
        title: String? = nil,
        surface: Surface = .solid,
        closeLabel: String? = nil,
        onClose: (() -> Void)? = nil,
        @ViewBuilder content: @escaping () -> SheetContent
    ) {
        self._open = open
        self.title = title
        self.surface = surface
        self.closeLabel = closeLabel
        self.onClose = onClose
        self.content = content
    }

    private func dismiss() {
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
                AcmeBottomSheetOverlay(
                    title: title,
                    surface: surface,
                    closeLabel: closeLabel ?? labels.close,
                    onDismiss: dismiss,
                    content: content
                )
            }
    }
}

/// Reusable visual sheet container shared by `AcmeBottomSheet` and inline preview captures.
public struct AcmeBottomSheetOverlay<SheetContent: View>: View {
    private let title: String?
    private let surface: Surface
    private let closeLabel: String?
    private let onBack: (() -> Void)?
    private let onDismiss: () -> Void
    private let content: () -> SheetContent

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.acmeGlassSheetCoordinator) private var sheetCoordinator

    /// - Parameter onBack: What the escape gesture of VoiceOver does in place of closing a sheet that
    ///   shows more than one screen, as an `AcmeMenuSheet` does.
    public init(
        title: String? = nil,
        surface: Surface = .solid,
        closeLabel: String? = nil,
        onBack: (() -> Void)? = nil,
        onDismiss: @escaping () -> Void,
        @ViewBuilder content: @escaping () -> SheetContent
    ) {
        self.title = title
        self.surface = surface
        self.closeLabel = closeLabel
        self.onBack = onBack
        self.onDismiss = onDismiss
        self.content = content
    }

    public var body: some View {
        let c = theme.colors

        ZStack(alignment: .bottom) {
            c.scrim
                .ignoresSafeArea()
                .onTapGesture(perform: onDismiss)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(closeLabel ?? labels.close)
                .accessibilityAddTraits(.isButton)
                .accessibilityAction { onDismiss() }
                // After the content, and not at all beside the close button that a title comes with.
                .accessibilitySortPriority(-1)
                .accessibilityHidden(title != nil)

            // Isolates drag offset state so `content()` does not re-evaluate on every drag frame.
            DraggableSheetContainer(
                title: title,
                surface: surface,
                closeLabel: closeLabel ?? labels.close,
                onDismiss: onDismiss,
                sheetContent: content()
            )
        }
        // With the scrim in it: what is beside a modal element is out of reach.
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape, onBack ?? onDismiss)
        .onAppear { sheetCoordinator?.sheetAppeared() }
        .onDisappear { sheetCoordinator?.sheetDisappeared() }
    }
}

private struct DraggableSheetContainer<SheetContent: View>: View {
    let title: String?
    let surface: Surface
    let closeLabel: String
    let onDismiss: () -> Void
    let sheetContent: SheetContent

    @Environment(\.acmeTheme) private var theme
    @State private var dragOffset: CGFloat = 0

    var body: some View {
        let c = theme.colors
        let corner = theme.radius.xl

        let sheetBody = VStack(alignment: .leading, spacing: 0) {
            VStack(spacing: theme.space.s2) {
                Capsule()
                    .fill(c.sheetHandle)
                    .frame(width: theme.space.s10, height: theme.space.s1)
                    .padding(.top, theme.space.s2_5)
                    .accessibilityHidden(true)

                if let title {
                    HStack(spacing: theme.space.s2) {
                        AcmeText(title, variant: .heading, tone: .primary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .accessibilityAddTraits(.isHeader)
                        AcmeIconButton(
                            icon: .x,
                            label: closeLabel,
                            variant: .ghost,
                            size: .sm,
                            action: onDismiss
                        )
                    }
                    .padding(.horizontal, theme.space.s4)
                    .padding(.bottom, theme.space.s2)
                } else {
                    Spacer().frame(height: theme.space.s1)
                }
            }
            .frame(maxWidth: .infinity)
            .contentShape(Rectangle())
            .gesture(dragGesture)

            sheetContent
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.bottom, theme.space.s4)

        Group {
            switch surface {
            case .solid:
                let shape = UnevenRoundedRectangle(
                    topLeadingRadius: corner,
                    bottomLeadingRadius: 0,
                    bottomTrailingRadius: 0,
                    topTrailingRadius: corner,
                    style: .continuous
                )
                sheetBody
                    .clipShape(shape)
                    .background {
                        // Down to the edge of the screen, under the home indicator. The content
                        // stays above it.
                        shape.fill(c.sheetBackground)
                            .acmeShadow(theme.shadow.overlay)
                            .ignoresSafeArea(.container, edges: .bottom)
                    }
            case .glass:
                GlassPanel(cornerRadius: corner, topCornersOnly: true, sheet: true) {
                    sheetBody
                }
            }
        }
        .offset(y: max(0, dragOffset))
    }

    private var dragGesture: some Gesture {
        DragGesture(minimumDistance: 4)
            .onChanged { value in
                if value.translation.height > 0 {
                    dragOffset = value.translation.height
                }
            }
            .onEnded { value in
                if value.translation.height > 80 || value.predictedEndTranslation.height > 160 {
                    onDismiss()
                } else {
                    withAnimation(theme.defaultSpring) {
                        dragOffset = 0
                    }
                }
            }
    }
}
