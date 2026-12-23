import SwiftUI

public enum AcmeReasoningStepStatus: String, Sendable, Hashable, CaseIterable {
    case pending
    case running
    case done
}

public struct AcmeReasoningStep: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let detail: String?
    public let status: AcmeReasoningStepStatus

    public init(
        id: String,
        label: String,
        detail: String? = nil,
        status: AcmeReasoningStepStatus = .done
    ) {
        self.id = id
        self.label = label
        self.detail = detail
        self.status = status
    }
}

/// Counts the seconds of a stream, one update each. It keeps the last count when the stream ends,
/// and goes on from where it was when its view comes back while the stream still runs.
@MainActor
@Observable
final class ElapsedSeconds {
    private(set) var seconds: Int?
    @ObservationIgnored private var start: ContinuousClock.Instant?

    /// Counts till its task is cancelled. `beat` is a second, but for a test that cannot wait.
    func count(beat: Duration = .seconds(1)) async {
        let clock = ContinuousClock()
        let start = start ?? clock.now
        self.start = start
        while !Task.isCancelled {
            let elapsed = Int((clock.now - start) / beat)
            if elapsed != seconds { seconds = elapsed }
            try? await clock.sleep(until: start.advanced(by: beat * (elapsed + 1)))
        }
    }

    func end() {
        start = nil
    }
}

/// Collapsible chain-of-thought disclosure displaying streaming or completed reasoning steps and elapsed duration.
public struct AcmeReasoning: View {
    private let steps: [AcmeReasoningStep]
    private let title: String?
    private let summary: String?
    private let streaming: Bool
    private let durationMs: Double?
    private let open: Bool?
    private let defaultOpen: Bool
    private let onOpenChange: ((Bool) -> Void)?

    @State private var uncontrolledOpen: Bool
    @State private var elapsed = ElapsedSeconds()
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        steps: [AcmeReasoningStep],
        title: String? = nil,
        summary: String? = nil,
        streaming: Bool = false,
        durationMs: Double? = nil,
        open: Bool? = nil,
        defaultOpen: Bool = false,
        onOpenChange: ((Bool) -> Void)? = nil
    ) {
        self.steps = steps
        self.title = title
        self.summary = summary
        self.streaming = streaming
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

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let headerTitle = title ?? labels.reasoning
        let counts = streaming && durationMs == nil
        let duration = durationMs.map(formatDurationMs) ?? elapsed.seconds.map { "\($0)s" }

        VStack(alignment: .leading, spacing: 0) {
            SwiftUI.Button(action: toggle) {
                HStack(spacing: theme.space.s2) {
                    if streaming {
                        AcmeSpinner(size: .sm)
                    } else {
                        AcmeIcon(.sparkles, size: .sm, color: c.accentDefault)
                    }
                    AcmeText(headerTitle, variant: .label, tone: .primary)
                    if let summary, !summary.isEmpty {
                        AcmeText(summary, variant: .detail, tone: .secondary, lineLimit: 1)
                    }
                    Spacer(minLength: theme.space.s2)
                    if let duration {
                        AcmeText(duration, variant: .footnote, tone: .secondary)
                            .monospacedDigit()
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
            .accessibilityLabel([headerTitle, summary].compactMap { $0 }.joined(separator: ", "))
            .accessibilityValue(duration ?? "")

            if isOpen {
                Rectangle()
                    .fill(c.borderDefault)
                    .frame(height: theme.border.widthThin)

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    ForEach(steps) { step in
                        HStack(alignment: .top, spacing: theme.space.s2) {
                            stepIndicator(for: step.status, colors: c)
                                .padding(.top, 2)
                            VStack(alignment: .leading, spacing: 2) {
                                AcmeText(step.label, variant: .detail, tone: .primary)
                                if let detail = step.detail, !detail.isEmpty {
                                    AcmeText(detail, variant: .footnote, tone: .secondary)
                                }
                            }
                        }
                        // The indicator tells the status by its shape and color alone.
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(spokenName(of: step))
                    }
                }
                .padding(theme.space.s3)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .task(id: counts) {
            if counts {
                await elapsed.count()
            } else {
                elapsed.end()
            }
        }
    }

    private func spokenName(of step: AcmeReasoningStep) -> String {
        let status = switch step.status {
        case .pending: labels.statusPending
        case .running: labels.statusRunning
        case .done: labels.statusSuccess
        }
        return [step.label, status, step.detail ?? ""].filter { !$0.isEmpty }.joined(separator: ", ")
    }

    @ViewBuilder
    private func stepIndicator(for status: AcmeReasoningStepStatus, colors c: ColorTokens) -> some View {
        switch status {
        case .pending:
            AcmeIcon(.clock, size: .xs, color: c.textTertiary)
        case .running:
            AcmeSpinner(size: .sm)
        case .done:
            AcmeIcon(.circleCheck, size: .xs, color: c.statusSuccess)
        }
    }
}
