import SwiftUI

public enum ThumbnailRatio: String, Sendable, Hashable, CaseIterable {
    case r16x9 = "16:9"
    case r1x1 = "1:1"
    case r4x3 = "4:3"
    case r9x16 = "9:16"

    public var aspectRatio: CGFloat {
        switch self {
        case .r16x9: 16.0 / 9.0
        case .r1x1: 1.0
        case .r4x3: 4.0 / 3.0
        case .r9x16: 9.0 / 16.0
        }
    }
}

/// Framed media preview in a fixed aspect ratio, with optional corner badge and progress bar.
public struct AcmeThumbnail: View {
    private let src: URL?
    private let alt: String
    private let ratio: ThumbnailRatio?
    private let badge: String?
    private let progress: Double?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        src: URL? = nil,
        alt: String = "",
        ratio: ThumbnailRatio? = nil,
        badge: String? = nil,
        progress: Double? = nil
    ) {
        self.src = src
        self.alt = alt
        self.ratio = ratio
        self.badge = badge
        self.progress = progress
    }

    private var resolvedRatio: ThumbnailRatio {
        ratio ?? defaults.thumbnail.ratio ?? .r16x9
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        ZStack {
            c.thumbnailBackground
            if let src {
                AsyncImage(url: src) { phase in
                    if case .success(let image) = phase {
                        image.resizable().scaledToFill()
                    } else {
                        AcmeIcon(.image, size: .lg, color: c.thumbnailIcon)
                    }
                }
            } else {
                AcmeIcon(.image, size: .lg, color: c.thumbnailIcon)
            }
        }
        .aspectRatio(resolvedRatio.aspectRatio, contentMode: .fill)
        .overlay(alignment: .bottomTrailing) {
            if let badge {
                AcmeBadge(badge, tone: .overlay)
                    .padding(theme.space.s2)
            }
        }
        .overlay(alignment: .bottom) {
            if let progress {
                let clamped = max(0, min(1, progress))
                GeometryReader { proxy in
                    ZStack(alignment: .leading) {
                        Rectangle().fill(c.overlayBackground)
                        Rectangle()
                            .fill(c.overlayAccent)
                            .frame(width: proxy.size.width * clamped)
                    }
                }
                .frame(height: theme.sizes.progress)
            }
        }
        .clipShape(shape)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(alt.isEmpty ? (badge ?? "") : alt)
        .accessibilityAddTraits(.isImage)
    }
}
