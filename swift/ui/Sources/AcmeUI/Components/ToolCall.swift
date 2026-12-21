import SwiftUI

public enum AcmeToolCallStatus: String, Sendable, Hashable, CaseIterable {
    case pending
    case running
    case success
    case error
}

/// Collapsible execution trace card showing a tool invocation name, status, duration, input payload, and output result.
public struct AcmeToolCall: View {
    private let name: String
    private let status: AcmeToolCallStatus
    private let input: String?
    private let output: String?
    private let durationMs: Double?
    private let open: Bool?
    private let defaultOpen: Bool
    private let onOpenChange: ((Bool) -> Void)?

    @State private var uncontrolledOpen: Bool
    @Environment(\.acmeTheme) private var theme

    public init(
        name: String,
        status: AcmeToolCallStatus,
        input: String? = nil,
        output: String? = nil,
        durationMs: Double? = nil,
        open: Bool? = nil,
        defaultOpen: Bool = false,
        onOpenChange: ((Bool) -> Void)? = nil
    ) {
        self.name = name
        self.status = status
        self.input = input
        self.output = output
        self.durationMs = durationMs
        self.open = open
        self.defaultOpen = defaultOpen
        self.onOpenChange = onOpenChange
        self._uncontrolledOpen = State(initialValue: defaultOpen)
    }

    private var isOpen: Bool {
        open ?? uncontrolledOpen
    }

    private func toggle() {
        let next = !isOpen
        if open == nil {
            uncontrolledOpen = next
        }
        onOpenChange?(next)
    }

    private var statusTone: BadgeTone {
        switch status {
        case .pending: return .neutral
        case .running: return .accent
        case .success: return .success
        case .error: return .danger
        }
    }

    private func formattedDuration(_ ms: Double) -> String {
        if ms >= 1000 {
            return String(format: "%.1fs", ms / 1000.0)
        }
        return "\(Int(ms.rounded()))ms"
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: 0) {
            SwiftUI.Button(action: toggle) {
                HStack(spacing: theme.space.s2) {
                    statusLeadingIcon(colors: c)
                    SwiftUI.Text(name)
                        .font(.system(size: theme.typography.detail.fontSize, weight: .semibold, design: .monospaced))
                        .foregroundStyle(c.textPrimary)
                        .lineLimit(1)
                    AcmeBadge(status.rawValue.capitalized, tone: statusTone)
                    Spacer(minLength: theme.space.s2)
                    if let durationMs {
                        AcmeText(formattedDuration(durationMs), variant: .footnote, tone: .secondary)
                    }
                    AcmeIcon(
                        isOpen ? .chevronUp : .chevronDown,
                        size: .sm,
                        color: c.accordionIcon
                    )
                }
                .padding(.horizontal, theme.space.s3)
                .padding(.vertical, theme.space.s2_5)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(name), \(status.rawValue)")

            if isOpen {
                Rectangle()
                    .fill(c.borderDefault)
                    .frame(height: theme.border.widthThin)

                VStack(alignment: .leading, spacing: theme.space.s2_5) {
                    if let input, !input.isEmpty {
                        payloadSection(title: "Input", body: input, colors: c)
                    }
                    if let output, !output.isEmpty {
                        payloadSection(title: "Output", body: output, colors: c)
                    }
                }
                .padding(theme.space.s3)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
    }

    @ViewBuilder
    private func statusLeadingIcon(colors c: ColorTokens) -> some View {
        switch status {
        case .pending:
            AcmeIcon(.clock, size: .sm, color: c.textTertiary)
        case .running:
            AcmeSpinner(size: .sm)
        case .success:
            AcmeIcon(.circleCheck, size: .sm, color: c.statusSuccess)
        case .error:
            AcmeIcon(.circleAlert, size: .sm, color: c.statusDanger)
        }
    }

    private func payloadSection(title: String, body: String, colors c: ColorTokens) -> some View {
        VStack(alignment: .leading, spacing: theme.space.s1) {
            AcmeText(title, variant: .footnote, tone: .secondary)
            SwiftUI.Text(body)
                .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                .foregroundStyle(c.textPrimary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(theme.space.s2)
                .background(c.backgroundBase)
                .clipShape(RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous))
        }
    }
}
