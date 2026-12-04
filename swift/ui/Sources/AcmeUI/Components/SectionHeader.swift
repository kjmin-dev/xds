import SwiftUI

/// Section title header with optional leading icon, description, and trailing action.
public struct AcmeSectionHeader<Action: View>: View {
    private let title: String
    private let description: String?
    private let icon: IconName?
    private let level: Int
    private let action: Action?

    @Environment(\.acmeTheme) private var theme

    public init(
        title: String,
        description: String? = nil,
        icon: IconName? = nil,
        level: Int = 2,
        @ViewBuilder action: () -> Action
    ) {
        self.title = title
        self.description = description
        self.icon = icon
        self.level = level
        self.action = action()
    }

    private var titleVariant: TextVariant {
        level <= 1 ? .title : .heading
    }

    public var body: some View {
        HStack(alignment: .center, spacing: theme.space.s3) {
            if let icon {
                AcmeIcon(icon, size: .md, color: theme.colors.textSecondary)
            }
            VStack(alignment: .leading, spacing: theme.space.s0_5) {
                AcmeText(title, variant: titleVariant, tone: .primary)
                    .accessibilityAddTraits(.isHeader)
                if let description {
                    AcmeText(description, variant: .detail, tone: .secondary)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if let action, !(Action.self == EmptyView.self) {
                action
            }
        }
    }
}

public extension AcmeSectionHeader where Action == EmptyView {
    init(
        title: String,
        description: String? = nil,
        icon: IconName? = nil,
        level: Int = 2
    ) {
        self.title = title
        self.description = description
        self.icon = icon
        self.level = level
        self.action = nil
    }
}
