import SwiftUI

public enum SkeletonShape: String, Sendable, Hashable, CaseIterable {
    case text
    case rect
    case circle
}

/// Loading placeholder in a text, rectangle, or circle shape. Stops pulsing under Reduce Motion.
public struct AcmeSkeleton: View {
    private let shape: SkeletonShape?
    private let width: CGFloat?
    private let height: CGFloat?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @State private var highlighted = false

    public init(
        shape: SkeletonShape? = nil,
        width: CGFloat? = nil,
        height: CGFloat? = nil
    ) {
        self.shape = shape
        self.width = width
        self.height = height
    }

    private var resolvedShape: SkeletonShape {
        shape ?? defaults.skeleton.shape ?? .text
    }

    public var body: some View {
        let c = theme.colors
        let fill = highlighted ? c.skeletonHighlight : c.skeletonBackground
        let defaultHeight: CGFloat = switch resolvedShape {
        case .text: theme.typography.body.fontSize
        case .rect: theme.sizes.controlLg * 2
        case .circle: theme.sizes.avatarLg
        }
        let h = height ?? defaultHeight
        let w = resolvedShape == .circle ? (width ?? h) : width

        Group {
            switch resolvedShape {
            case .circle:
                Circle().fill(fill)
            case .text:
                RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous).fill(fill)
            case .rect:
                RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous).fill(fill)
            }
        }
        .frame(width: w, height: h)
        .frame(maxWidth: w == nil ? .infinity : nil, alignment: .leading)
        .onAppear {
            guard !theme.reducedMotion else { return }
            withAnimation(
                .easeInOut(duration: theme.motion.durationPulse / 2).repeatForever(autoreverses: true)
            ) {
                highlighted = true
            }
        }
        .accessibilityHidden(true)
    }
}
