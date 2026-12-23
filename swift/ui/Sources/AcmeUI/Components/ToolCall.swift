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
    @Environment(\.acmeLabels) private var labels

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

    private var statusLabel: String {
        switch status {
        case .pending: return labels.statusPending
        case .running: return labels.statusRunning
        case .success: return labels.statusSuccess
        case .error: return labels.statusError
        }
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
                    AcmeBadge(statusLabel, tone: statusTone)
                    Spacer(minLength: theme.space.s2)
                    if let durationMs {
                        AcmeText(formatDurationMs(durationMs), variant: .footnote, tone: .secondary)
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
            .accessibilityLabel("\(name), \(statusLabel)")

            if isOpen {
                Rectangle()
                    .fill(c.borderDefault)
                    .frame(height: theme.border.widthThin)

                VStack(alignment: .leading, spacing: theme.space.s2_5) {
                    if let input, !input.isEmpty {
                        payloadSection(title: labels.toolInput, body: input, colors: c)
                    }
                    if let output, !output.isEmpty {
                        payloadSection(title: labels.toolOutput, body: output, colors: c)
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
