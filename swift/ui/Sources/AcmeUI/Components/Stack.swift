import SwiftUI

public enum AcmeStackLayout: String, Sendable, Hashable, CaseIterable {
    case vertical
    case horizontal
}

public enum AcmeStackGap: String, Sendable, Hashable, CaseIterable {
    case none
    case xs
    case sm
    case md
    case lg
    case xl
}

public enum AcmeStackAlign: String, Sendable, Hashable, CaseIterable {
    case start
    case center
    case end
    case stretch
}

public enum AcmeStackJustify: String, Sendable, Hashable, CaseIterable {
    case start
    case center
    case end
    case between
}

/// Tokenized vertical or horizontal flex-like layout container.
public struct AcmeStack<Content: View>: View {
    private let layout: AcmeStackLayout?
    private let gap: AcmeStackGap
    private let align: AcmeStackAlign
    private let justify: AcmeStackJustify
    private let wrap: Bool
    private let content: () -> Content

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        layout: AcmeStackLayout? = nil,
        gap: AcmeStackGap = .md,
        align: AcmeStackAlign = .stretch,
        justify: AcmeStackJustify = .start,
        wrap: Bool = false,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.layout = layout
        self.gap = gap
        self.align = align
        self.justify = justify
        self.wrap = wrap
        self.content = content
    }

    private var resolvedLayout: AcmeStackLayout {
        layout ?? defaults.stack.layout ?? .vertical
    }

    private var spacing: CGFloat {
        switch gap {
        case .none: 0
        case .xs: theme.space.s1
        case .sm: theme.space.s2
        case .md: theme.space.s3
        case .lg: theme.space.s4
        case .xl: theme.space.s6
        }
    }

    private var horizontalAlignment: HorizontalAlignment {
        switch align {
        case .start, .stretch: .leading
        case .center: .center
        case .end: .trailing
        }
    }

    private var verticalAlignment: VerticalAlignment {
        switch align {
        case .start, .stretch: .top
        case .center: .center
        case .end: .bottom
        }
    }

    private var frameAlignment: Alignment {
        switch (resolvedLayout, justify) {
        case (.vertical, .start), (.vertical, .between): .topLeading
        case (.vertical, .center): .center
        case (.vertical, .end): .bottomLeading
        case (.horizontal, .start), (.horizontal, .between): .leading
        case (.horizontal, .center): .center
        case (.horizontal, .end): .trailing
        }
    }

    public var body: some View {
        Group {
            if resolvedLayout == .horizontal {
                if wrap {
                    HStack(alignment: verticalAlignment, spacing: spacing) {
                        content()
                    }
                } else {
                    HStack(alignment: verticalAlignment, spacing: spacing) {
                        content()
                    }
                }
            } else {
                VStack(alignment: horizontalAlignment, spacing: spacing) {
                    content()
                }
            }
        }
        .frame(maxWidth: align == .stretch ? .infinity : nil, alignment: frameAlignment)
    }
}
