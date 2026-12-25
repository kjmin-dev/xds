import SwiftUI

/// Overlapping avatars for several people, with an overflow count badge when exceeding `max`.
public struct AcmeAvatarStack: View {
    private let people: [AvatarPerson]
    private let size: AvatarSize?
    private let maxCount: Int
    private let label: String?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        people: [AvatarPerson],
        size: AvatarSize? = nil,
        max: Int = 4,
        label: String? = nil
    ) {
        self.people = people
        self.size = size
        self.maxCount = Swift.max(1, max)
        self.label = label
    }

    private var resolvedSize: AvatarSize {
        size ?? defaults.avatarStack.size ?? .md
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
        case .sm, .md: .footnote
        case .lg, .xl: .label
        }
    }

    private var accessibilityText: String {
        if let label { return label }
        return people.map(\.name).joined(separator: ", ")
    }

    public var body: some View {
        let c = theme.colors
        let shown = Array(people.prefix(maxCount))
        let overflow = max(0, people.count - shown.count)
        let overlap = -(diameter * 0.28)
        let ring = theme.border.widthThick

        HStack(spacing: overlap) {
            ForEach(shown) { person in
                AcmeAvatar(name: person.name, src: person.src, size: resolvedSize)
                    .overlay(Circle().stroke(c.avatarRing, lineWidth: ring))
            }
            if overflow > 0 {
                ZStack {
                    Circle().fill(c.avatarOverflowBackground)
                    AcmeText.styled(
                        "+\(overflow)",
                        variant: textVariant,
                        tone: .inherit,
                        color: c.avatarOverflowText
                    )
                }
                .frame(width: diameter, height: diameter)
                .overlay(Circle().stroke(c.avatarRing, lineWidth: ring))
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText)
        .accessibilityAddTraits(.isImage)
    }
}
