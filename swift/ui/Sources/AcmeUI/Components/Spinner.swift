import SwiftUI

/// Indeterminate spinning progress indicator. Stays static when Reduce Motion is enabled.
public struct AcmeSpinner: View {
    private let size: ControlSize?
    private let color: Color?
    private let label: String?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @State private var angle: Double = 0

    public init(
        size: ControlSize? = nil,
        color: Color? = nil,
        label: String? = nil
    ) {
        self.size = size
        self.color = color
        self.label = label
    }

    private var resolvedSize: ControlSize {
        size ?? defaults.spinner.size ?? .md
    }

    private var diameter: CGFloat {
        switch resolvedSize {
        case .sm: theme.sizes.spinnerSm
        case .md: theme.sizes.spinnerMd
        case .lg: theme.sizes.spinnerLg
        }
    }

    public var body: some View {
        let tint = color ?? theme.colors.accentDefault
        let stroke = theme.border.widthThick

        ZStack {
            Circle()
                .stroke(tint.opacity(0.22), lineWidth: stroke)
            Circle()
                .trim(from: 0, to: 0.28)
                .stroke(tint, style: StrokeStyle(lineWidth: stroke, lineCap: .round))
                .rotationEffect(.degrees(angle))
        }
        .frame(width: diameter, height: diameter)
        .onAppear {
            guard !theme.reducedMotion else { return }
            withAnimation(.linear(duration: 0.85).repeatForever(autoreverses: false)) {
                angle = 360
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label ?? "")
        // It is announced only with a label: what it stands in says that it loads.
        .accessibilityHidden(label == nil)
    }
}
