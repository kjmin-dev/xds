import SwiftUI
import UIKit

public enum AcmeAgentApprovalTone: String, Sendable, Hashable, CaseIterable {
    case low
    case medium
    case high
}

public enum AcmeAgentApprovalStatus: String, Sendable, Hashable, CaseIterable {
    case pending
    case approved
    case rejected
    case edited
}

/// Inline human-in-the-loop confirmation card for approving, rejecting, or editing a proposed agent action.
public struct AcmeAgentApproval: View {
    private let title: String
    private let description: String?
    private let tone: AcmeAgentApprovalTone?
    private let status: AcmeAgentApprovalStatus
    private let details: String?
    private let approveLabel: String?
    private let rejectLabel: String?
    private let editLabel: String?
    private let onApprove: (() -> Void)?
    private let onReject: (() -> Void)?
    private let onEdit: (() -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels

    public init(
        title: String,
        description: String? = nil,
        tone: AcmeAgentApprovalTone? = nil,
        status: AcmeAgentApprovalStatus = .pending,
        details: String? = nil,
        approveLabel: String? = nil,
        rejectLabel: String? = nil,
        editLabel: String? = nil,
        onApprove: (() -> Void)? = nil,
        onReject: (() -> Void)? = nil,
        onEdit: (() -> Void)? = nil
    ) {
        self.title = title
        self.description = description
        self.tone = tone
        self.status = status
        self.details = details
        self.approveLabel = approveLabel
        self.rejectLabel = rejectLabel
        self.editLabel = editLabel
        self.onApprove = onApprove
        self.onReject = onReject
        self.onEdit = onEdit
    }

    private var resolvedTone: AcmeAgentApprovalTone {
        tone ?? defaults.agentApproval.tone ?? .medium
    }

    private var accentColor: Color {
        let c = theme.colors
        switch resolvedTone {
        case .low: return c.approvalLow
        case .medium: return c.approvalMedium
        case .high: return c.approvalHigh
        }
    }

    private var riskLabel: String {
        switch resolvedTone {
        case .low: return labels.riskLow
        case .medium: return labels.riskMedium
        case .high: return labels.riskHigh
        }
    }

    private func statusLabel(_ status: AcmeAgentApprovalStatus) -> String {
        switch status {
        case .pending: return labels.statusPending
        case .approved: return labels.approved
        case .rejected: return labels.rejected
        case .edited: return labels.edited
        }
    }

    private var statusBadgeTone: BadgeTone {
        switch status {
        case .pending: return .neutral
        case .approved: return .success
        case .rejected: return .danger
        case .edited: return .accent
        }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        HStack(spacing: 0) {
            Rectangle()
                .fill(accentColor)
                .frame(width: theme.space.s1)

            VStack(alignment: .leading, spacing: theme.space.s3) {
                HStack(alignment: .top, spacing: theme.space.s2) {
                    AcmeIcon(.shield, size: .sm, color: accentColor)
                    VStack(alignment: .leading, spacing: theme.space.s1) {
                        AcmeText(title, variant: .bodyStrong, tone: .primary)
                        // In words as well: the color of the edge is not the only sign.
                        AcmeText(riskLabel, variant: .footnote, tone: .secondary)
                        if let description, !description.isEmpty {
                            AcmeText(description, variant: .detail, tone: .secondary)
                        }
                    }
                    Spacer(minLength: theme.space.s2)
                    AcmeBadge(statusLabel(status), tone: statusBadgeTone)
                }

                if let details, !details.isEmpty {
                    SwiftUI.Text(details)
                        .font(.system(size: theme.typography.detail.fontSize, design: .monospaced))
                        .foregroundStyle(c.textPrimary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(theme.space.s2_5)
                        .background(c.backgroundBase)
                        .clipShape(RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
                                .strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin)
                        )
                }

                if status == .pending {
                    HStack(spacing: theme.space.s2) {
                        if let onApprove {
                            AcmeButton(
                                approveLabel ?? labels.approve,
                                variant: resolvedTone == .high ? .danger : .primary,
                                size: .sm,
                                action: onApprove
                            )
                        }
                        if let onEdit {
                            AcmeButton(
                                editLabel ?? labels.edit,
                                variant: .secondary,
                                size: .sm,
                                action: onEdit
                            )
                        }
                        if let onReject {
                            AcmeButton(
                                rejectLabel ?? labels.reject,
                                variant: .ghost,
                                size: .sm,
                                action: onReject
                            )
                        }
                    }
                }
            }
            .padding(theme.space.s3)
            .frame(maxWidth: .infinity, alignment: .leading)
            // What is asked to be approved is never cut short.
            .fixedSize(horizontal: false, vertical: true)
        }
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
        .onChange(of: status) { _, next in
            guard next != .pending else { return }
            UIAccessibility.post(notification: .announcement, argument: statusLabel(next))
        }
    }
}
