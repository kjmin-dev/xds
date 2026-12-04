import SwiftUI

public enum MediaLayout: String, Sendable, Hashable, CaseIterable {
    case vertical
    case horizontal
}

/// Media-led card combining a thumbnail, title, metadata, optional leading avatar/icon, and action.
public struct AcmeMediaCard<Leading: View, Action: View>: View {
    private let src: URL?
    private let alt: String
    private let ratio: ThumbnailRatio
    private let badge: String?
    private let progress: Double?
    private let title: String
    private let meta: String?
    private let layout: MediaLayout?
    private let onPress: (() -> Void)?
    private let leading: Leading?
    private let action: Action?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        src: URL? = nil,
        alt: String = "",
        ratio: ThumbnailRatio = .r16x9,
        badge: String? = nil,
        progress: Double? = nil,
        title: String,
        meta: String? = nil,
        layout: MediaLayout? = nil,
        onPress: (() -> Void)? = nil,
        @ViewBuilder leading: () -> Leading,
        @ViewBuilder action: () -> Action
    ) {
        self.src = src
        self.alt = alt
        self.ratio = ratio
        self.badge = badge
        self.progress = progress
        self.title = title
        self.meta = meta
        self.layout = layout
        self.onPress = onPress
        self.leading = leading()
        self.action = action()
    }

    private var resolvedLayout: MediaLayout {
        layout ?? defaults.mediaCard.layout ?? .vertical
    }

    public var body: some View {
        let thumb = AcmeThumbnail(
            src: src,
            alt: alt,
            ratio: ratio,
            badge: badge,
            progress: progress
        )

        let info = HStack(alignment: .top, spacing: theme.space.s2_5) {
            if let leading, !(Leading.self == EmptyView.self) {
                leading
            }
            VStack(alignment: .leading, spacing: theme.space.s1) {
                AcmeText(title, variant: .bodyStrong, tone: .primary, lineLimit: 2)
                if let meta {
                    AcmeText(meta, variant: .footnote, tone: .secondary, lineLimit: 1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let action, !(Action.self == EmptyView.self) {
                action
            }
        }

        AcmeCard(flush: true, onPress: onPress) {
            switch resolvedLayout {
            case .vertical:
                VStack(alignment: .leading, spacing: 0) {
                    thumb
                    info.padding(theme.space.s3)
                }
            case .horizontal:
                HStack(alignment: .center, spacing: theme.space.s3) {
                    thumb.frame(width: 120)
                    info
                }
                .padding(theme.space.s3)
            }
        }
    }
}

public extension AcmeMediaCard where Leading == EmptyView, Action == EmptyView {
    init(
        src: URL? = nil,
        alt: String = "",
        ratio: ThumbnailRatio = .r16x9,
        badge: String? = nil,
        progress: Double? = nil,
        title: String,
        meta: String? = nil,
        layout: MediaLayout? = nil,
        onPress: (() -> Void)? = nil
    ) {
        self.src = src
        self.alt = alt
        self.ratio = ratio
        self.badge = badge
        self.progress = progress
        self.title = title
        self.meta = meta
        self.layout = layout
        self.onPress = onPress
        self.leading = nil
        self.action = nil
    }
}
