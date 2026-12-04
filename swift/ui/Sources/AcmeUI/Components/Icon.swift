import SwiftUI

public enum IconSize: String, Sendable, Hashable, CaseIterable {
    case xs
    case sm
    case md
    case lg
    case xl
}

private let iconGrid: CGFloat = 24
private let iconStrokeWidth: CGFloat = 2

/// Renders an icon from `design/icons` on the shared 24x24 vector grid.
public struct AcmeIcon: View {
    private let name: IconName
    private let size: IconSize?
    private let color: Color?
    private let filled: Bool
    private let label: String?
    private let directional: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.layoutDirection) private var layoutDirection

    public init(
        _ name: IconName,
        size: IconSize? = nil,
        color: Color? = nil,
        filled: Bool = false,
        label: String? = nil,
        directional: Bool = false
    ) {
        self.name = name
        self.size = size
        self.color = color
        self.filled = filled
        self.label = label
        self.directional = directional
    }

    private var side: CGFloat {
        let resolved = size ?? defaults.icon.size ?? .md
        let s = theme.sizes
        switch resolved {
        case .xs: return s.iconXs
        case .sm: return s.iconSm
        case .md: return s.iconMd
        case .lg: return s.iconLg
        case .xl: return s.iconXl
        }
    }

    public var body: some View {
        let tint = color ?? theme.colors.textPrimary
        let mirrored = directional && layoutDirection == .rightToLeft
        let drawing = Canvas { context, canvasSize in
            let unit = min(canvasSize.width, canvasSize.height) / iconGrid
            var transform = CGAffineTransform.identity
            if mirrored {
                transform = transform.translatedBy(x: canvasSize.width, y: 0).scaledBy(x: -1, y: 1)
            }
            transform = transform.scaledBy(x: unit, y: unit)
            context.concatenate(transform)

            let strokeStyle = StrokeStyle(
                lineWidth: iconStrokeWidth,
                lineCap: .round,
                lineJoin: .round
            )
            for cgPath in SvgPathParser.paths(for: name) {
                let path = Path(cgPath)
                if filled {
                    context.fill(path, with: .color(tint))
                }
                context.stroke(path, with: .color(tint), style: strokeStyle)
            }
        }
        .frame(width: side, height: side)

        if let label {
            drawing
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(label)
                .accessibilityAddTraits(.isImage)
        } else {
            drawing.accessibilityHidden(true)
        }
    }
}
