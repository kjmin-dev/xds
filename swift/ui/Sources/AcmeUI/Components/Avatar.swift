import SwiftUI

public enum AvatarSize: String, Sendable, Hashable, CaseIterable {
    case sm
    case md
    case lg
    case xl
}

public struct AvatarPerson: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let name: String
    public let src: URL?

    public init(id: String? = nil, name: String, src: URL? = nil) {
        self.id = id ?? name
        self.name = name
        self.src = src
    }
}

/// Stands for a person or a team by a picture, or by their initials when there is none.
public struct AcmeAvatar: View {
    private let name: String
    private let src: URL?
    private let size: AvatarSize?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(name: String, src: URL? = nil, size: AvatarSize? = nil) {
        self.name = name
        self.src = src
        self.size = size
    }

    private var resolvedSize: AvatarSize {
        size ?? defaults.avatar.size ?? .md
    }

    private var diameter: CGFloat {
        switch resolvedSize {
        case .sm: theme.sizes.avatarSm
        case .md: theme.sizes.avatarMd
        case .lg: theme.sizes.avatarLg
        case .xl: theme.sizes.avatarXl
        }
    }

    private var textVariant: TextVariant {
        switch resolvedSize {
        case .sm: .footnote
        case .md: .label
        case .lg: .bodyStrong
        case .xl: .heading
        }
    }

    private var initials: String {
        let parts = name.split(whereSeparator: { $0.isWhitespace })
        if parts.isEmpty { return "?" }
        if parts.count == 1 { return String(parts[0].prefix(2)).uppercased() }
        let first = parts.first?.first.map(String.init) ?? ""
        let last = parts.last?.first.map(String.init) ?? ""
        return (first + last).uppercased()
    }

    public var body: some View {
        let c = theme.colors
        ZStack {
            Circle().fill(c.avatarBackground)
            if let src {
                AsyncImage(url: src) { phase in
                    if case .success(let image) = phase {
                        image.resizable().scaledToFill()
                    } else {
                        AcmeText.styled(initials, variant: textVariant, tone: .inherit, color: c.avatarText)
                    }
                }
            } else {
                AcmeText.styled(initials, variant: textVariant, tone: .inherit, color: c.avatarText)
            }
        }
        .frame(width: diameter, height: diameter)
        .clipShape(Circle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(name)
        .accessibilityAddTraits(.isImage)
    }
}
