import SwiftUI
import UIKit

public struct AcmeLightboxItem: Sendable, Hashable, Identifiable {
    public let id: String
    public let src: String?
    public let alt: String
    public let caption: String?

    public init(id: String, src: String? = nil, alt: String, caption: String? = nil) {
        self.id = id
        self.src = src
        self.alt = alt
        self.caption = caption
    }
}

/// Full-screen media viewer modal with gallery navigation, captions, and zoom support.
public struct AcmeLightbox: View {
    private let open: Bool
    private let items: [AcmeLightboxItem]
    private let index: Int
    private let closeLabel: String?
    private let previousLabel: String?
    private let nextLabel: String?
    private let onIndexChange: ((Int) -> Void)?
    private let onOpenChange: ((Bool) -> Void)?

    @State private var focus = ModalFocus()
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.acmeGlassBlurOverride) private var glassBlurOverride
    @Environment(\.acmeGlassSheetCoordinator) private var sheetCoordinator
    @Environment(\.acmeInlineOverlays) private var inlineOverlays

    public init(
        open: Bool,
        items: [AcmeLightboxItem],
        index: Int = 0,
        closeLabel: String? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        onIndexChange: ((Int) -> Void)? = nil,
        onOpenChange: ((Bool) -> Void)? = nil
    ) {
        self.open = open
        self.items = items
        self.index = index
        self.closeLabel = closeLabel
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.onIndexChange = onIndexChange
        self.onOpenChange = onOpenChange
    }

    private var clampedIndex: Int {
        guard !items.isEmpty else { return 0 }
        return max(0, min(items.count - 1, index))
    }

    public var body: some View {
        let shown = open && !items.isEmpty

        Color.clear
            // Drawn inline, the overlay has the room of this view.
            .frame(
                maxWidth: inlineOverlays && shown ? .infinity : 0,
                maxHeight: inlineOverlays && shown ? .infinity : 0
            )
            .acmeOverlayPresentation(
                isPresented: shown,
                inline: inlineOverlays,
                theme: theme,
                defaults: defaults,
                labels: labels,
                colorScheme: colorScheme,
                layoutDirection: layoutDirection,
                glassBlurOverride: glassBlurOverride,
                sheetCoordinator: sheetCoordinator
            ) {
                LightboxOverlay(
                    items: items,
                    index: clampedIndex,
                    closeLabel: closeLabel ?? labels.close,
                    previousLabel: previousLabel ?? labels.previousSlide,
                    nextLabel: nextLabel ?? labels.nextSlide,
                    focus: focus,
                    onIndexChange: { onIndexChange?($0) },
                    onClose: { onOpenChange?(false) }
                )
            }
            .onChange(of: shown, initial: true) { was, now in
                if now { focus.opens() } else if was { focus.closes() }
            }
    }
}

/// The viewer over a dimmed app.
struct LightboxOverlay: View {
    let items: [AcmeLightboxItem]
    let index: Int
    let closeLabel: String
    let previousLabel: String
    let nextLabel: String
    let focus: ModalFocus
    let onIndexChange: (Int) -> Void
    let onClose: () -> Void

    @State private var zoomed = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.layoutDirection) private var layoutDirection

    /// Moves by one, and stops at both ends.
    private func step(_ by: Int) {
        let next = index + by
        guard items.indices.contains(next) else { return }
        onIndexChange(next)
    }

    var body: some View {
        let c = theme.colors
        let current = items[index]
        let mirrored = layoutDirection == .rightToLeft

        ZStack {
            c.scrim
                .ignoresSafeArea()
                .onTapGesture(perform: onClose)
                .accessibilityHidden(true)

            VStack(spacing: theme.space.s3) {
                HStack(spacing: theme.space.s2) {
                    AcmeBadge("\(index + 1) / \(items.count)", tone: .overlay)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(labels.formatStepProgress(index + 1, of: items.count))
                    Spacer()
                    AcmeIconButton(
                        icon: .maximize,
                        label: labels.zoom,
                        variant: .secondary,
                        size: .sm,
                        selected: zoomed
                    ) {
                        withAnimation(theme.fastSpring) { zoomed.toggle() }
                    }
                    AcmeIconButton(
                        icon: .x, label: closeLabel, variant: .secondary, size: .sm, action: onClose
                    )
                    .keyboardShortcut(.cancelAction)
                }

                media(current)

                if let caption = current.caption, !caption.isEmpty {
                    AcmeText(caption, variant: .detail, tone: .primary, alignment: .center)
                }

                if items.count > 1 {
                    HStack(spacing: theme.space.s3) {
                        AcmeButton(
                            previousLabel, variant: .secondary, size: .sm, disabled: index == 0
                        ) {
                            step(-1)
                        }
                        .keyboardShortcut(mirrored ? .rightArrow : .leftArrow, modifiers: [])
                        AcmeButton(
                            nextLabel, variant: .secondary, size: .sm,
                            disabled: index == items.count - 1
                        ) {
                            step(1)
                        }
                        .keyboardShortcut(mirrored ? .leftArrow : .rightArrow, modifiers: [])
                    }
                }
            }
            .padding(theme.space.s4)
            .background(c.backgroundSurface)
            .clipShape(RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
                    .strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin)
            )
            .padding(theme.space.s4)
        }
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(.isModal)
        .accessibilityLabel(current.alt)
        .accessibilityAction(.escape, onClose)
        .onAppear(perform: focus.enters)
        .onChange(of: index) {
            zoomed = false
            UIAccessibility.post(notification: .announcement, argument: items[index].alt)
        }
    }

    private func media(_ item: AcmeLightboxItem) -> some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        return ZStack {
            shape.fill(c.thumbnailBackground)
            if let url = item.src.flatMap(URL.init), url.scheme != nil {
                AsyncImage(url: url) { phase in
                    if case .success(let image) = phase {
                        image
                            .resizable()
                            .scaledToFit()
                            .scaleEffect(zoomed ? 1.5 : 1.0)
                    } else {
                        AcmeIcon(.image, size: .xl, color: c.thumbnailIcon)
                    }
                }
            } else {
                AcmeIcon(.image, size: .xl, color: c.thumbnailIcon)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 220, maxHeight: 380)
        .clipShape(shape)
        .accessibilityElement()
        .accessibilityLabel(item.alt)
        .accessibilityAddTraits(.isImage)
    }
}
