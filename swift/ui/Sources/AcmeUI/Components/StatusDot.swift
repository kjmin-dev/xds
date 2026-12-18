import SwiftUI

public enum StatusDotTone: String, Sendable, Hashable, CaseIterable {
    case neutral
    case accent
    case success
    case warning
    case danger
}

public enum StatusDotSize: String, Sendable, Hashable, CaseIterable {
    case sm
    case md
    case lg
}

/// Compact semantic status indicator dot with optional reduced-motion-aware pulse and text label.
public struct AcmeStatusDot: View {
    private let tone: StatusDotTone?
    private let size: StatusDotSize?
    private let pulse: Bool
    private let label: String?

    @State private var pulsing = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.accessibilityReduceMotion) private var accessibilityReduceMotion

    public init(
        tone: StatusDotTone? = nil,
        size: StatusDotSize? = nil,
        pulse: Bool = false,
        label: String? = nil
    ) {
        self.tone = tone
        self.size = size
        self.pulse = pulse
        self.label = label
    }

    private var resolvedTone: StatusDotTone {
        tone ?? defaults.statusDot.tone ?? .neutral
    }

    private var resolvedSize: StatusDotSize {
        size ?? defaults.statusDot.size ?? .md
    }

    private var dotColor: Color {
        let c = theme.colors
        switch resolvedTone {
        case .accent: return c.textAccent
        case .success: return c.statusSuccess
        case .warning: return c.statusWarning
        case .danger: return c.statusDanger
        case .neutral: return c.textSecondary
        }
    }

    private var diameter: CGFloat {
        switch resolvedSize {
        case .sm: return 6
        case .md: return 8
        case .lg: return 10
        }
    }

    private var shouldAnimatePulse: Bool {
        pulse && !accessibilityReduceMotion && !theme.reducedMotion
    }

    public var body: some View {
        HStack(alignment: .center, spacing: theme.space.s2) {
            ZStack {
                if shouldAnimatePulse {
                    Circle()
                        .fill(dotColor)
                        .frame(width: diameter, height: diameter)
                        .scaleEffect(pulsing ? 2.2 : 1)
                        .opacity(pulsing ? 0 : 0.5)
                        .onAppear {
                            withAnimation(
                                .easeOut(duration: 1.6).repeatForever(autoreverses: false)
                            ) {
                                pulsing = true
                            }
                        }
                        .onDisappear {
                            pulsing = false
                        }
                }

                Circle()
                    .fill(dotColor)
                    .frame(width: diameter, height: diameter)
            }
            .frame(width: diameter, height: diameter)
            .accessibilityHidden(label != nil)

            if let label {
                AcmeText(label, variant: .detail, tone: .primary)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
