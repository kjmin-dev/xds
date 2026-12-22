import SwiftUI

public struct AcmeLightboxItem: Sendable, Hashable, Identifiable {
    public let id: String
    public let src: String
    public let alt: String
    public let caption: String?

    public init(id: String, src: String, alt: String, caption: String? = nil) {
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

    @State private var zoomed = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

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
        if open, !items.isEmpty {
            let c = theme.colors
            let current = items[clampedIndex]

            ZStack {
                c.scrim
                    .ignoresSafeArea()
                    .onTapGesture {
                        zoomed = false
                        onOpenChange?(false)
                    }

                VStack(spacing: theme.space.s3) {
                    HStack(spacing: theme.space.s2) {
                        AcmeBadge("\(clampedIndex + 1) / \(items.count)", tone: .overlay)
                        Spacer()
                        AcmeIconButton(
                            icon: .maximize,
                            label: labels.zoom,
                            variant: .secondary,
                            size: .sm
                        ) {
                            withAnimation(theme.fastSpring) {
                                zoomed.toggle()
                            }
                        }
                        AcmeIconButton(
                            icon: .x,
                            label: closeLabel ?? labels.close,
                            variant: .secondary,
                            size: .sm
                        ) {
                            zoomed = false
                            onOpenChange?(false)
                        }
                    }

                    ZStack {
                        RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                            .fill(c.thumbnailBackground)
                        if let url = URL(string: current.src), url.scheme != nil {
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
                    .clipShape(RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous))
                    .accessibilityLabel(current.alt)

                    if let caption = current.caption, !caption.isEmpty {
                        AcmeText(caption, variant: .detail, tone: .primary)
                            .padding(.horizontal, theme.space.s3)
                            .padding(.vertical, theme.space.s1_5)
                            .background(c.backgroundSurface)
                            .clipShape(RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous))
                    }

                    if items.count > 1 {
                        HStack(spacing: theme.space.s3) {
                            AcmeButton(
                                previousLabel ?? labels.previousSlide,
                                variant: .secondary,
                                size: .sm,
                                disabled: clampedIndex <= 0
                            ) {
                                zoomed = false
                                onIndexChange?(max(0, clampedIndex - 1))
                            }
                            AcmeButton(
                                nextLabel ?? labels.nextSlide,
                                variant: .secondary,
                                size: .sm,
                                disabled: clampedIndex >= items.count - 1
                            ) {
                                zoomed = false
                                onIndexChange?(min(items.count - 1, clampedIndex + 1))
                            }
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
        }
    }
}
