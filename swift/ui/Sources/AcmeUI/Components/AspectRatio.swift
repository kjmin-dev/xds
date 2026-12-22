import SwiftUI

public enum AcmeAspectRatioValue: String, Sendable, Hashable, CaseIterable {
    case r1x1 = "1:1"
    case r4x3 = "4:3"
    case r16x9 = "16:9"
    case r21x9 = "21:9"
    case r3x4 = "3:4"

    public var ratio: CGFloat {
        switch self {
        case .r1x1: 1.0
        case .r4x3: 4.0 / 3.0
        case .r16x9: 16.0 / 9.0
        case .r21x9: 21.0 / 9.0
        case .r3x4: 3.0 / 4.0
        }
    }
}

/// Constrains child media or layout content to a semantic aspect ratio.
public struct AcmeAspectRatio<Content: View>: View {
    private let ratio: AcmeAspectRatioValue?
    private let content: () -> Content

    @Environment(\.acmeDefaults) private var defaults

    public init(
        ratio: AcmeAspectRatioValue? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.ratio = ratio
        self.content = content
    }

    private var resolvedRatio: AcmeAspectRatioValue {
        ratio ?? defaults.aspectRatio.ratio ?? .r16x9
    }

    public var body: some View {
        Color.clear
            .aspectRatio(resolvedRatio.ratio, contentMode: .fit)
            .overlay {
                content()
            }
            .clipped()
    }
}
